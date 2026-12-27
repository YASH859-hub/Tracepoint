import { create } from 'zustand';
import {
  ApiError,
  type AnalystProfile,
  tracepointService,
} from '../services/tracepointService';
import type {
  Alert,
  AlertStatus,
  Asset,
  CaseNote,
  DataSourceHealth,
  Identity,
  Incident,
  MitigationActionId,
  SecurityEvent,
  SimulationResult,
} from '../types/security';

export type SelectedGraphItem =
  | { type: 'node'; id: string }
  | { type: 'edge'; id: string }
  | null;

export const ANALYST_ROSTER = [
  'Unassigned',
  'sarah.lindqvist',
  'marcus.chen',
  'david.okafor',
  'priya.nair',
];

interface TracepointState {
  loading: boolean;
  error: string | null;
  analyst: AnalystProfile | null;
  authRequired: boolean;
  authLoading: boolean;
  authError: string | null;

  incidents: Incident[];
  alerts: Alert[];
  events: SecurityEvent[];
  assets: Asset[];
  identities: Identity[];
  dataSources: DataSourceHealth[];
  generatedAt: string | null;

  // Analyst triage & case notes (persisted via backend API)
  caseNotes: CaseNote[];
  incomingAlertToast: { id: string; title: string; severity: 'high' | 'medium' } | null;

  // Command palette, global search & shortcuts
  paletteOpen: boolean;
  shortcutsOpen: boolean;
  globalQuery: string;

  // Launch Console transition state
  launchTransitionActive: boolean;

  // Live stream state (Event Stream screen)
  livePaused: boolean;
  liveEventsReceived: number;
  unsubscribeLive: (() => void) | null;

  // Selected incident & Attack Paths playback state
  selectedIncidentId: string;
  timeMachineIndex: number;
  timeMachinePlaying: boolean;
  timeMachineSpeed: 0.5 | 1 | 2 | 4;
  selectedGraphItem: SelectedGraphItem;

  // Event drawer state
  inspectedEventId: string | null;

  // Defensive Simulator state
  selectedMitigations: MitigationActionId[];
  simulationResult: SimulationResult | null;
  simulationLoading: boolean;

  // Actions
  login: (username: string, password: string) => Promise<void>;
  logout: () => void;
  loadInitialData: (opts?: { simulateError?: boolean }) => Promise<void>;
  selectIncident: (incidentId: string) => void;
  setTimeMachineIndex: (index: number) => void;
  setTimeMachinePlaying: (playing: boolean) => void;
  setTimeMachineSpeed: (speed: 0.5 | 1 | 2 | 4) => void;
  setSelectedGraphItem: (item: SelectedGraphItem) => void;
  setInspectedEventId: (eventId: string | null) => void;
  setLivePaused: (paused: boolean) => void;
  startLiveStream: () => void;
  stopLiveStream: () => void;
  updateAlertStatus: (alertId: string, status: AlertStatus) => void;
  assignAlert: (alertId: string, assignee: string) => void;
  addCaseNote: (targetType: 'alert' | 'incident', targetId: string, text: string) => void;
  dismissIncomingToast: () => void;
  setPaletteOpen: (open: boolean) => void;
  setShortcutsOpen: (open: boolean) => void;
  setGlobalQuery: (q: string) => void;
  setLaunchTransitionActive: (active: boolean) => void;
  toggleMitigation: (id: MitigationActionId) => Promise<void>;
  setMitigations: (ids: MitigationActionId[]) => Promise<void>;
  runSimulationForCurrent: () => Promise<void>;
}

export const useTracepointStore = create<TracepointState>((set, get) => ({
  loading: true,
  error: null,
  analyst: null,
  authRequired: !tracepointService.getAccessToken(),
  authLoading: false,
  authError: null,

  incidents: [],
  alerts: [],
  events: [],
  assets: [],
  identities: [],
  dataSources: [],
  generatedAt: null,

  caseNotes: [],
  incomingAlertToast: null,

  paletteOpen: false,
  shortcutsOpen: false,
  globalQuery: '',

  launchTransitionActive: false,

  livePaused: false,
  liveEventsReceived: 0,
  unsubscribeLive: null,

  selectedIncidentId: 'inc-2026-0101',
  timeMachineIndex: 0,
  timeMachinePlaying: false,
  timeMachineSpeed: 1,
  selectedGraphItem: null,

  inspectedEventId: null,

  selectedMitigations: ['session_revocation', 'privilege_removal'],
  simulationResult: null,
  simulationLoading: false,

  login: async (username, password) => {
    set({ authLoading: true, authError: null });
    try {
      const res = await tracepointService.login(username, password);
      set({
        analyst: res.analyst,
        authRequired: false,
        authLoading: false,
        authError: null,
      });
      await get().loadInitialData();
    } catch (err) {
      set({
        authLoading: false,
        authError: err instanceof Error ? err.message : 'Sign-in failed.',
      });
    }
  },

  logout: () => {
    get().stopLiveStream();
    tracepointService.clearAccessToken();
    set({
      analyst: null,
      authRequired: true,
      authError: null,
      incidents: [],
      alerts: [],
      events: [],
      assets: [],
      identities: [],
      dataSources: [],
      caseNotes: [],
      simulationResult: null,
    });
  },

  loadInitialData: async (opts) => {
    if (!tracepointService.getAccessToken()) {
      set({ loading: false, authRequired: true, error: null });
      return;
    }

    set({ loading: true, error: null });
    try {
      const [me, snap, notes] = await Promise.all([
        tracepointService.fetchMe(),
        tracepointService.fetchSnapshot(opts),
        tracepointService.fetchCaseNotes(),
      ]);
      const primary = snap.incidents[0];

      set({
        loading: false,
        authRequired: false,
        analyst: me,
        incidents: snap.incidents,
        alerts: snap.alerts,
        events: snap.events,
        assets: snap.assets,
        identities: snap.identities,
        dataSources: snap.dataSources,
        generatedAt: snap.generatedAt,
        caseNotes: notes,
        selectedIncidentId: primary?.id ?? '',
        timeMachineIndex: 0,
        selectedGraphItem: null,
      });

      await get().runSimulationForCurrent();
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        set({
          loading: false,
          authRequired: true,
          analyst: null,
          error: null,
        });
        return;
      }
      set({
        loading: false,
        error: err instanceof Error ? err.message : 'Failed to load telemetry snapshot.',
      });
    }
  },

  selectIncident: (incidentId) => {
    set({
      selectedIncidentId: incidentId,
      timeMachineIndex: 0,
      timeMachinePlaying: false,
      selectedGraphItem: null,
    });
    void get().runSimulationForCurrent();
  },

  setTimeMachineIndex: (index) => set({ timeMachineIndex: Math.max(0, index) }),
  setTimeMachinePlaying: (playing) => set({ timeMachinePlaying: playing }),
  setTimeMachineSpeed: (speed) => set({ timeMachineSpeed: speed }),
  setSelectedGraphItem: (item) => set({ selectedGraphItem: item }),
  setInspectedEventId: (eventId) => set({ inspectedEventId: eventId }),
  setLivePaused: (paused) => set({ livePaused: paused }),

  startLiveStream: () => {
    const existing = get().unsubscribeLive;
    if (existing) return;
    const unsub = tracepointService.subscribeLiveEvents((ev) => {
      if (get().livePaused) return;
      set((state) => ({
        events: [ev, ...state.events].slice(0, 420),
        liveEventsReceived: state.liveEventsReceived + 1,
        incomingAlertToast:
          ev.severity === 'medium'
            ? { id: ev.id, title: ev.summary, severity: 'medium' }
            : state.incomingAlertToast,
      }));
    });
    set({ unsubscribeLive: unsub });
  },

  stopLiveStream: () => {
    const existing = get().unsubscribeLive;
    if (existing) {
      existing();
      set({ unsubscribeLive: null });
    }
  },

  updateAlertStatus: (alertId, status) => {
    const previous = get().alerts;
    set((state) => ({
      alerts: state.alerts.map((a) => (a.id === alertId ? { ...a, status } : a)),
    }));
    void tracepointService
      .updateAlert(alertId, { status })
      .then((updated) => {
        set((state) => ({
          alerts: state.alerts.map((a) => (a.id === alertId ? updated : a)),
        }));
      })
      .catch(() => {
        set({ alerts: previous });
      });
  },

  assignAlert: (alertId, assignee) => {
    const previous = get().alerts;
    set((state) => ({
      alerts: state.alerts.map((a) => (a.id === alertId ? { ...a, assignee } : a)),
    }));
    void tracepointService
      .updateAlert(alertId, { assignee })
      .then((updated) => {
        set((state) => ({
          alerts: state.alerts.map((a) => (a.id === alertId ? updated : a)),
        }));
      })
      .catch(() => {
        set({ alerts: previous });
      });
  },

  addCaseNote: (targetType, targetId, text) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    void tracepointService
      .createCaseNote(targetType, targetId, trimmed)
      .then((created) => {
        set((state) => ({ caseNotes: [created, ...state.caseNotes] }));
      })
      .catch((err) => {
        set({
          error: err instanceof Error ? err.message : 'Failed to save case note.',
        });
      });
  },

  dismissIncomingToast: () => set({ incomingAlertToast: null }),
  setPaletteOpen: (open) => set({ paletteOpen: open }),
  setShortcutsOpen: (open) => set({ shortcutsOpen: open }),
  setGlobalQuery: (q) => set({ globalQuery: q }),
  setLaunchTransitionActive: (active) => set({ launchTransitionActive: active }),

  toggleMitigation: async (id) => {
    const current = get().selectedMitigations;
    const next = current.includes(id)
      ? current.filter((item) => item !== id)
      : [...current, id];
    set({ selectedMitigations: next });
    await get().runSimulationForCurrent();
  },

  setMitigations: async (ids) => {
    set({ selectedMitigations: ids });
    await get().runSimulationForCurrent();
  },

  runSimulationForCurrent: async () => {
    const { selectedIncidentId, selectedMitigations, incidents } = get();
    if (!selectedIncidentId || incidents.length === 0) return;
    set({ simulationLoading: true });
    try {
      const result = await tracepointService.simulateMitigation(
        selectedIncidentId,
        selectedMitigations
      );
      set({ simulationResult: result, simulationLoading: false });
    } catch {
      set({ simulationLoading: false });
    }
  },
}));
