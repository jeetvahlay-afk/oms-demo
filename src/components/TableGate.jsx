import { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { MapPin, QrCode, Users } from 'lucide-react';

export function TableGate({ tables }) {
  const [qrMap, setQrMap] = useState({});

  useEffect(() => {
    let cancelled = false;
    const buildQrs = async () => {
      const next = {};
      for (const tbl of tables) {
        try {
          const url = new URL(window.location.origin);
          url.searchParams.set('table', tbl.code);
          next[tbl.id] = await QRCode.toDataURL(url.toString(), {
            width: 320,
            margin: 2,
            color: { dark: '#3B0810', light: '#FFFBF4' },
          });
        } catch {
          // ignore
        }
      }
      if (!cancelled) setQrMap(next);
    };
    buildQrs();
    return () => {
      cancelled = true;
    };
  }, [tables]);

  const groupedTables = useMemo(() => {
    const map = new Map();
    for (const t of tables) {
      const zone = t.zone || 'Main Dining';
      if (!map.has(zone)) map.set(zone, []);
      map.get(zone).push(t);
    }
    return Array.from(map.entries());
  }, [tables]);

  return (
    <div className="space-y-5 animate-stage-enter">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-sm font-extrabold uppercase tracking-wider text-[var(--ink-muted)]">
          Scan Your Table QR Code
        </h2>
        <span className="text-xs text-[var(--ink-muted)]">{tables.length} tables available</span>
      </div>

      <div className="space-y-5">
        {groupedTables.map(([zone, zoneTables]) => (
          <div key={zone} className="space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--brand-maroon)] dark:text-[var(--brand-gold-bright)]">
              <MapPin className="w-3.5 h-3.5" />
              <span>{zone}</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
              {zoneTables.map((t) => (
                <div
                  key={t.id}
                  className="interactive-card rounded-2xl border border-[var(--surface-border)] bg-[var(--surface-card)] overflow-hidden shadow-xs flex flex-col"
                >
                  {/* Maroon & Gold Header Strip */}
                  <div className="bg-gradient-to-r from-[#4A0E14] to-[#7A1C24] px-3.5 py-2.5 flex items-center justify-between border-b border-[var(--brand-gold)]/40">
                    <div>
                      <span className="block text-[9px] font-bold uppercase tracking-widest text-[#E5A93B]">
                        {zone}
                      </span>
                      <span className="font-display font-extrabold text-base tracking-tight text-[#FAF2E6] tabular-nums">
                        {t.code}
                      </span>
                    </div>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-black/25 text-[#FAF2E6] border border-[#E5A93B]/35">
                      <Users className="w-3 h-3 text-[#E5A93B]" />
                      <span>{t.seats}</span>
                    </span>
                  </div>

                  {/* Framed QR Code */}
                  <div className="p-4 flex-1 flex items-center justify-center bg-gradient-to-b from-[var(--surface-card)] to-[var(--surface-elevated)]/40">
                    {qrMap[t.id] ? (
                      <div className="rounded-xl border border-[var(--brand-gold)]/45 bg-[#FFFBF4] p-2 shadow-sm">
                        <img
                          src={qrMap[t.id]}
                          alt={`QR code for ${t.code}`}
                          className="w-32 h-32 sm:w-36 sm:h-36 object-contain"
                        />
                      </div>
                    ) : (
                      <div className="w-32 h-32 sm:w-36 sm:h-36 rounded-xl bg-[var(--surface-elevated)] flex items-center justify-center">
                        <QrCode className="w-8 h-8 text-[var(--brand-gold)]" />
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
