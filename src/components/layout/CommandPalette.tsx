import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  GitBranch,
  Home,
  LayoutDashboard,
  Search,
  Server,
  ShieldCheck,
} from 'lucide-react';
import { useTracepointStore } from '../../store/useTracepointStore';

interface PaletteItem {
  id: string;
  group: string;
  title: string;
  meta: string;
  icon: typeof Search;
  action: () => void;
}

export function CommandPalette() {
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const {
    paletteOpen,
    setPaletteOpen,
    incidents,
    alerts,
    assets,
    selectIncident,
    setInspectedEventId,
    setSelectedGraphItem,
  } = useTracepointStore();

  const [query, setQuery] = useState('');
  const [selectedIdx, setSelectedIdx] = useState(0);

  useEffect(() => {
    if (paletteOpen) {
      setQuery('');
      setSelectedIdx(0);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [paletteOpen]);

  const items = useMemo<PaletteItem[]>(() => {
    const base: PaletteItem[] = [
      {
        id: 'nav-cc',
        group: 'Navigate',
        title: 'Command Center',
        meta: '/console',
        icon: LayoutDashboard,
        action: () => navigate('/console'),
      },
      {
        id: 'nav-events',
        group: 'Navigate',
        title: 'Event Stream',
        meta: '/console/events',
        icon: Activity,
        action: () => navigate('/console/events'),
      },
      {
        id: 'nav-paths',
        group: 'Navigate',
        title: 'Attack Paths',
        meta: '/console/attack-paths',
        icon: GitBranch,
        action: () => navigate('/console/attack-paths'),
      },
      {
        id: 'nav-sim',
        group: 'Navigate',
        title: 'Defensive Simulator',
        meta: '/console/simulator',
        icon: ShieldCheck,
        action: () => navigate('/console/simulator'),
      },
      {
        id: 'nav-home',
        group: 'Navigate',
        title: 'Home Overview',
        meta: '/',
        icon: Home,
        action: () => navigate('/'),
      },
    ];

    const incItems: PaletteItem[] = incidents.map((inc) => ({
      id: `inc-${inc.id}`,
      group: 'Incidents',
      title: `${inc.code} — ${inc.title}`,
      meta: `${inc.eventIds.length} events`,
      icon: GitBranch,
      action: () => {
        selectIncident(inc.id);
        navigate('/console/attack-paths');
      },
    }));

    const alertItems: PaletteItem[] = alerts.map((al) => ({
      id: `al-${al.id}`,
      group: 'Alerts',
      title: `${al.id} — ${al.title}`,
      meta: al.severity.toUpperCase(),
      icon: AlertTriangle,
      action: () => {
        if (al.eventIds[0]) setInspectedEventId(al.eventIds[0]);
      },
    }));

    const assetItems: PaletteItem[] = assets.slice(0, 14).map((ast) => ({
      id: `ast-${ast.id}`,
      group: 'Assets',
      title: ast.label,
      meta: `${ast.ip} · ${ast.zone}`,
      icon: Server,
      action: () => {
        navigate('/console/attack-paths');
        setSelectedGraphItem({ type: 'node', id: ast.id });
      },
    }));

    const all = [...base, ...incItems, ...alertItems, ...assetItems];
    const q = query.trim().toLowerCase();
    if (!q) return all.slice(0, 14);
    return all
      .filter((it) => `${it.group} ${it.title} ${it.meta}`.toLowerCase().includes(q))
      .slice(0, 16);
  }, [incidents, alerts, assets, query, navigate, selectIncident, setInspectedEventId, setSelectedGraphItem]);

  useEffect(() => {
    setSelectedIdx(0);
  }, [query]);

  useEffect(() => {
    if (!paletteOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPaletteOpen(false);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIdx((i) => Math.min(items.length - 1, i + 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIdx((i) => Math.max(0, i - 1));
      } else if (e.key === 'Enter' && items[selectedIdx]) {
        e.preventDefault();
        items[selectedIdx].action();
        setPaletteOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [paletteOpen, items, selectedIdx, setPaletteOpen]);

  return (
    <AnimatePresence>
      {paletteOpen && (
        <div
          className="fixed inset-0 z-[90] flex items-start justify-center pt-[14vh] px-4"
          role="dialog"
          aria-modal="true"
          aria-label="Command palette"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            onClick={() => setPaletteOpen(false)}
            className="absolute inset-0 bg-black/70"
          />
          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.99 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.99 }}
            transition={{ duration: 0.15, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full max-w-xl border border-[#26262B] bg-[#111114] text-[#E9E9EC]"
          >
            <div className="flex items-center gap-2.5 border-b border-[#26262B] px-3.5 py-3">
              <Search className="h-4 w-4 text-[#FF4A0A]" aria-hidden="true" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search screens, incidents, alerts, hosts, IPs..."
                className="w-full bg-transparent font-mono text-xs text-[#E9E9EC] placeholder-[#8E8E96] focus:outline-none"
              />
              <kbd className="border border-[#26262B] px-1.5 py-0.5 font-mono text-[10px] text-[#8E8E96]">
                ESC
              </kbd>
            </div>

            <div className="max-h-[360px] overflow-y-auto py-1.5">
              {items.length === 0 ? (
                <div className="px-4 py-8 text-center font-mono text-xs text-[#8E8E96]">
                  No matching commands or records.
                </div>
              ) : (
                items.map((item, idx) => {
                  const Icon = item.icon;
                  const active = idx === selectedIdx;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onMouseEnter={() => setSelectedIdx(idx)}
                      onClick={() => {
                        item.action();
                        setPaletteOpen(false);
                      }}
                      className={`flex w-full items-center justify-between gap-3 px-3.5 py-2 text-left font-mono text-xs transition-colors ${
                        active ? 'bg-[#17171C] text-[#E9E9EC]' : 'text-[#8E8E96]'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <Icon
                          className={`h-3.5 w-3.5 shrink-0 ${
                            active ? 'text-[#FF4A0A]' : 'text-[#8E8E96]'
                          }`}
                          aria-hidden="true"
                        />
                        <span className="truncate">{item.title}</span>
                      </div>
                      <div className="flex shrink-0 items-center gap-2 text-[10px]">
                        <span className="uppercase tracking-[0.06em] text-[#8E8E96]">
                          {item.meta}
                        </span>
                        {active && <ArrowRight className="h-3 w-3 text-[#FF4A0A]" aria-hidden="true" />}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
