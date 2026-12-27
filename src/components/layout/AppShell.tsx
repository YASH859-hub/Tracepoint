import { type ReactNode, useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  Activity,
  GitBranch,
  Home,
  Keyboard,
  LayoutDashboard,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useTracepointStore } from '../../store/useTracepointStore';
import { computeFullIncidentRisk } from '../../services/riskEngine';
import { AnalystLoginGate } from '../auth/AnalystLoginGate';
import { EventDetailDrawer } from '../common/EventDetailDrawer';
import { CommandPalette } from './CommandPalette';
import { ShortcutsModal } from './ShortcutsModal';

const NAV_ITEMS = [
  { to: '/console', label: 'Command Center', icon: LayoutDashboard, end: true, keyHint: '1' },
  { to: '/console/events', label: 'Event Stream', icon: Activity, end: false, keyHint: '2' },
  { to: '/console/attack-paths', label: 'Attack Paths', icon: GitBranch, end: false, keyHint: '3' },
  { to: '/console/simulator', label: 'Simulator', icon: ShieldCheck, end: false, keyHint: '4' },
];

export function AppShell({ children }: { children: ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const {
    analyst,
    authRequired,
    incidents,
    events,
    assets,
    identities,
    selectedIncidentId,
    inspectedEventId,
    incomingAlertToast,
    logout,
    setInspectedEventId,
    setPaletteOpen,
    setShortcutsOpen,
    shortcutsOpen,
    paletteOpen,
    dismissIncomingToast,
  } = useTracepointStore();

  // Global keyboard shortcuts for SOC analysts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT' ||
        target?.isContentEditable;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen(!paletteOpen);
        return;
      }

      if (inInput) return;

      if (e.key === '?') {
        e.preventDefault();
        setShortcutsOpen(!shortcutsOpen);
      } else if (e.key === '[') {
        setCollapsed((c) => !c);
      } else if (e.key === '1') {
        navigate('/console');
      } else if (e.key === '2') {
        navigate('/console/events');
      } else if (e.key === '3') {
        navigate('/console/attack-paths');
      } else if (e.key === '4') {
        navigate('/console/simulator');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [navigate, paletteOpen, shortcutsOpen, setPaletteOpen, setShortcutsOpen]);

  // Auto-dismiss incoming simulated alert toast
  useEffect(() => {
    if (!incomingAlertToast) return;
    const t = window.setTimeout(dismissIncomingToast, 5500);
    return () => window.clearTimeout(t);
  }, [incomingAlertToast, dismissIncomingToast]);

  const assetCritMap = new Map(assets.map((a) => [a.id, a.criticality]));
  const assetMap = new Map(assets.map((a) => [a.id, a]));
  const identityMap = new Map(identities.map((i) => [i.id, i]));

  const criticalCount = incidents.filter(
    (inc) => computeFullIncidentRisk(inc, events, assetCritMap).band === 'critical'
  ).length;

  const activeNav = NAV_ITEMS.find((n) =>
    n.end ? location.pathname === n.to : location.pathname.startsWith(n.to)
  );
  const selectedIncident = incidents.find((i) => i.id === selectedIncidentId);
  const inspectedEvent = inspectedEventId
    ? events.find((e) => e.id === inspectedEventId) ?? null
    : null;

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#08080A] text-[#E9E9EC]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[100] focus:bg-[#FF4A0A] focus:px-3 focus:py-1.5 focus:font-mono focus:text-xs focus:font-semibold focus:text-[#08080A]"
      >
        Skip to main content
      </a>

      {/* Collapsible Sidebar (#0B0B0E) */}
      <aside
        className={`flex shrink-0 flex-col border-r border-[#26262B] bg-[#0B0B0E] transition-[width] duration-150 ${
          collapsed ? 'w-[58px]' : 'w-[228px]'
        }`}
        aria-label="Console navigation"
      >
        {/* Brand */}
        <div className="flex h-14 items-center justify-between border-b border-[#26262B] px-3">
          <Link to="/" className="flex min-w-0 items-center gap-2" title="Back to Home">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center bg-[#FF4A0A] font-doto text-xs font-bold text-[#08080A]">
              TP
            </span>
            {!collapsed && (
              <span className="truncate font-doto text-[15px] font-bold tracking-[0.06em] text-[#E9E9EC]">
                TRACEPOINT
              </span>
            )}
          </Link>
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title="Toggle sidebar ([)"
            className="hidden h-7 w-7 shrink-0 items-center justify-center border border-transparent text-[#8E8E96] hover:border-[#26262B] hover:text-[#E9E9EC] md:inline-flex"
          >
            {collapsed ? (
              <PanelLeftOpen className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <PanelLeftClose className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 space-y-1 p-2">
          {NAV_ITEMS.map(({ to, label, icon: Icon, end, keyHint }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              title={collapsed ? `${label} (${keyHint})` : undefined}
              className={({ isActive }) =>
                `group flex items-center gap-2.5 border px-2.5 py-2 font-mono text-[12px] whitespace-nowrap transition-colors ${
                  isActive
                    ? 'border-[#FF4A0A]/60 bg-[#111114] text-[#E9E9EC]'
                    : 'border-transparent text-[#8E8E96] hover:bg-[#111114]/70 hover:text-[#E9E9EC]'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <Icon
                    className={`h-4 w-4 shrink-0 ${isActive ? 'text-[#FF4A0A]' : 'text-[#8E8E96]'}`}
                    aria-hidden="true"
                  />
                  {!collapsed && <span className="truncate">{label}</span>}
                  {!collapsed && to === '/console' && criticalCount > 0 ? (
                    <span className="ml-auto font-mono text-[10px] tabular-nums text-[#FF1F3D]">
                      {criticalCount}
                    </span>
                  ) : !collapsed ? (
                    <span className="ml-auto font-mono text-[10px] text-[#52525B]">{keyHint}</span>
                  ) : null}
                </>
              )}
            </NavLink>
          ))}

          <div className="my-2 border-t border-[#26262B]" />

          <Link
            to="/"
            title="Home Page"
            className="flex items-center gap-2.5 border border-transparent px-2.5 py-2 font-mono text-[12px] text-[#8E8E96] transition-colors hover:bg-[#111114]/70 hover:text-[#E9E9EC]"
          >
            <Home className="h-4 w-4 shrink-0" aria-hidden="true" />
            {!collapsed && <span className="truncate">Home Overview</span>}
          </Link>
        </nav>

        {!collapsed && (
          <div className="space-y-2 border-t border-[#26262B] px-3 py-3 text-[11px]">
            {analyst && (
              <div className="flex items-center justify-between gap-2 border border-[#26262B] bg-[#111114] px-2.5 py-1.5">
                <div className="min-w-0">
                  <div className="truncate font-mono text-[10px] text-[#E9E9EC]">
                    {analyst.username}
                  </div>
                  <div className="font-mono text-[9px] uppercase text-[#8E8E96]">
                    {analyst.role}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={logout}
                  aria-label="Sign out"
                  title="Sign out"
                  className="text-[#8E8E96] hover:text-[#FF4A0A]"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            )}
            {selectedIncident && (
              <div>
                <div className="text-[10px] uppercase tracking-[0.06em] text-[#8E8E96]">
                  Active Case
                </div>
                <div className="mt-0.5 truncate font-mono font-medium text-[#E9E9EC]">
                  {selectedIncident.code}
                </div>
              </div>
            )}
            <button
              type="button"
              onClick={() => setShortcutsOpen(true)}
              className="flex w-full items-center justify-between border border-[#26262B] bg-[#111114] px-2.5 py-1.5 font-mono text-[10px] text-[#8E8E96] hover:border-[#FF4A0A]/60 hover:text-[#E9E9EC]"
            >
              <span className="inline-flex items-center gap-1.5">
                <Keyboard className="h-3 w-3" aria-hidden="true" />
                Shortcuts
              </span>
              <kbd className="text-[#E9E9EC]">?</kbd>
            </button>
          </div>
        )}
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Top Bar with global Ctrl+K search & SIMULATED DATA */}
        <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-[#26262B] bg-[#0B0B0E] px-4 md:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <h1 className="truncate font-doto text-lg font-bold tracking-[0.02em] text-[#E9E9EC]">
              {activeNav?.label ?? 'TRACEPOINT'}
            </h1>
            {selectedIncident &&
              (location.pathname.includes('/attack-paths') ||
                location.pathname.includes('/simulator')) && (
                <>
                  <span className="text-[#26262B]" aria-hidden="true">/</span>
                  <span className="hidden truncate font-mono text-[11px] text-[#8E8E96] sm:inline">
                    {selectedIncident.code}
                  </span>
                </>
              )}
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            {/* Global Search / Ctrl+K trigger */}
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="inline-flex h-8 items-center gap-2 border border-[#26262B] bg-[#111114] px-2.5 font-mono text-[11px] text-[#8E8E96] transition-colors hover:border-[#FF4A0A]/60 hover:text-[#E9E9EC]"
            >
              <Search className="h-3.5 w-3.5 text-[#FF4A0A]" aria-hidden="true" />
              <span className="hidden sm:inline">Search console...</span>
              <kbd className="hidden border border-[#26262B] px-1 py-0.2 text-[9px] text-[#8E8E96] md:inline">
                Ctrl+K
              </kbd>
            </button>

            <span
              className="inline-flex h-8 items-center whitespace-nowrap border border-[#FF4A0A]/50 bg-[#FF4A0A]/10 px-2.5 font-mono text-[10px] font-medium uppercase tracking-[0.05em] text-[#FF4A0A]"
              title="All telemetry, identities, IP ranges (RFC 5737), and ML anomaly scores are synthetic and stored locally."
            >
              SIMULATED DATA
            </span>
          </div>
        </header>

        {/* Animated Page Container */}
        <main id="main-content" className="relative min-h-0 flex-1 overflow-y-auto p-4 md:p-5">
          <AnimatePresence mode="wait">
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              className="h-full"
            >
              {authRequired ? <AnalystLoginGate /> : children}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Incoming Simulated Alert Toast */}
      <AnimatePresence>
        {incomingAlertToast && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            transition={{ duration: 0.18 }}
            role="status"
            className="fixed bottom-4 right-4 z-50 flex max-w-sm items-start gap-3 border border-[#FF4A0A]/60 bg-[#111114] px-3.5 py-2.5 font-mono text-[11px]"
          >
            <div className="min-w-0 flex-1">
              <div className="text-[10px] uppercase tracking-[0.06em] text-[#FF4A0A]">
                Simulated Event · {incomingAlertToast.id}
              </div>
              <button
                type="button"
                onClick={() => {
                  setInspectedEventId(incomingAlertToast.id);
                  dismissIncomingToast();
                }}
                className="mt-0.5 block truncate text-left text-[#E9E9EC] hover:text-[#FF4A0A]"
              >
                {incomingAlertToast.title}
              </button>
            </div>
            <button
              type="button"
              onClick={dismissIncomingToast}
              aria-label="Dismiss notification"
              className="text-[#8E8E96] hover:text-[#E9E9EC]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Global Event Detail Drawer */}
      <EventDetailDrawer
        event={inspectedEvent}
        identityName={
          inspectedEvent?.identityId
            ? identityMap.get(inspectedEvent.identityId)?.displayName
            : undefined
        }
        srcHostname={
          inspectedEvent?.srcAssetId
            ? assetMap.get(inspectedEvent.srcAssetId)?.hostname
            : undefined
        }
        dstHostname={
          inspectedEvent?.dstAssetId
            ? assetMap.get(inspectedEvent.dstAssetId)?.hostname
            : undefined
        }
        onClose={() => setInspectedEventId(null)}
      />

      <CommandPalette />
      <ShortcutsModal />
    </div>
  );
}
