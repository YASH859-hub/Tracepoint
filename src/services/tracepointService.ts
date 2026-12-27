import type {
  Alert,
  AlertStatus,
  CaseNote,
  DashboardSnapshot,
  DataSourceHealth,
  Incident,
  MitigationActionId,
  SecurityEvent,
  SimulationResult,
} from '../types/security';
import { runDefensiveSimulation } from './simulationEngine';

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8000/api/v1';
const TOKEN_STORAGE_KEY = 'tracepoint_access_token';

export interface AnalystProfile {
  username: string;
  displayName: string;
  role: 'analyst' | 'senior_analyst' | 'admin';
}

export interface LoginResponse {
  accessToken: string;
  tokenType: 'bearer';
  analyst: AnalystProfile;
}

export interface PaginatedEvents {
  items: SecurityEvent[];
  total: number;
  limit: number;
  offset: number;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export interface TracepointService {
  getAccessToken(): string | null;
  clearAccessToken(): void;
  login(username: string, password: string): Promise<LoginResponse>;
  fetchMe(): Promise<AnalystProfile>;
  fetchSnapshot(options?: { simulateError?: boolean }): Promise<DashboardSnapshot>;
  fetchIncidentById(incidentId: string): Promise<Incident | null>;
  fetchEventsByIds(eventIds: string[]): Promise<SecurityEvent[]>;
  fetchEventsPage(params?: {
    q?: string;
    severity?: string;
    detectionMethod?: string;
    category?: string;
    incidentId?: string;
    incidentOnly?: boolean;
    limit?: number;
    offset?: number;
  }): Promise<PaginatedEvents>;
  updateAlert(
    alertId: string,
    patch: { status?: AlertStatus; assignee?: string }
  ): Promise<Alert>;
  fetchCaseNotes(targetType?: 'alert' | 'incident', targetId?: string): Promise<CaseNote[]>;
  createCaseNote(
    targetType: 'alert' | 'incident',
    targetId: string,
    text: string
  ): Promise<CaseNote>;
  fetchDataSources(): Promise<DataSourceHealth[]>;
  simulateMitigation(
    incidentId: string,
    actionIds: MitigationActionId[]
  ): Promise<SimulationResult>;
  subscribeLiveEvents(onEvent: (event: SecurityEvent) => void): () => void;
}

class ApiTracepointService implements TracepointService {
  private cachedSnapshot: DashboardSnapshot | null = null;
  private liveCounter = 1;

  getAccessToken(): string | null {
    try {
      return window.sessionStorage.getItem(TOKEN_STORAGE_KEY);
    } catch {
      return null;
    }
  }

  private setAccessToken(token: string): void {
    try {
      window.sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
    } catch {
      // ignore storage errors in restricted contexts
    }
  }

  clearAccessToken(): void {
    try {
      window.sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    } catch {
      // ignore
    }
  }

  private async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const token = this.getAccessToken();
    const headers = new Headers(init.headers);
    if (!headers.has('Content-Type') && init.body) {
      headers.set('Content-Type', 'application/json');
    }
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }

    const res = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      headers,
    });

    if (!res.ok) {
      let message = `Request failed (${res.status})`;
      try {
        const body = (await res.json()) as { detail?: string };
        if (body?.detail) message = body.detail;
      } catch {
        // ignore JSON parse failure
      }
      if (res.status === 401) {
        this.clearAccessToken();
      }
      throw new ApiError(message, res.status);
    }

    return (await res.json()) as T;
  }

  async login(username: string, password: string): Promise<LoginResponse> {
    const data = await this.request<LoginResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
    this.setAccessToken(data.accessToken);
    return data;
  }

  async fetchMe(): Promise<AnalystProfile> {
    return this.request<AnalystProfile>('/auth/me');
  }

  async fetchSnapshot(options?: { simulateError?: boolean }): Promise<DashboardSnapshot> {
    if (options?.simulateError) {
      throw new Error('Simulated service layer error: unable to fetch telemetry snapshot.');
    }
    const snap = await this.request<DashboardSnapshot>('/snapshot');
    this.cachedSnapshot = snap;
    return snap;
  }

  async fetchIncidentById(incidentId: string): Promise<Incident | null> {
    try {
      return await this.request<Incident>(`/incidents/${encodeURIComponent(incidentId)}`);
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) return null;
      throw err;
    }
  }

  async fetchEventsByIds(eventIds: string[]): Promise<SecurityEvent[]> {
    if (eventIds.length === 0) return [];
    const params = new URLSearchParams();
    for (const id of eventIds) params.append('ids', id);
    return this.request<SecurityEvent[]>(`/events/batch?${params.toString()}`);
  }

  async fetchEventsPage(params: {
    q?: string;
    severity?: string;
    detectionMethod?: string;
    category?: string;
    incidentId?: string;
    incidentOnly?: boolean;
    limit?: number;
    offset?: number;
  } = {}): Promise<PaginatedEvents> {
    const qs = new URLSearchParams();
    if (params.q) qs.set('q', params.q);
    if (params.severity && params.severity !== 'all') qs.set('severity', params.severity);
    if (params.detectionMethod && params.detectionMethod !== 'all') {
      qs.set('detectionMethod', params.detectionMethod);
    }
    if (params.category && params.category !== 'all') qs.set('category', params.category);
    if (params.incidentId) qs.set('incidentId', params.incidentId);
    if (params.incidentOnly) qs.set('incidentOnly', 'true');
    if (params.limit !== undefined) qs.set('limit', String(params.limit));
    if (params.offset !== undefined) qs.set('offset', String(params.offset));
    return this.request<PaginatedEvents>(`/events?${qs.toString()}`);
  }

  async updateAlert(
    alertId: string,
    patch: { status?: AlertStatus; assignee?: string }
  ): Promise<Alert> {
    return this.request<Alert>(`/alerts/${encodeURIComponent(alertId)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  }

  async fetchCaseNotes(
    targetType?: 'alert' | 'incident',
    targetId?: string
  ): Promise<CaseNote[]> {
    const qs = new URLSearchParams();
    if (targetType) qs.set('targetType', targetType);
    if (targetId) qs.set('targetId', targetId);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return this.request<CaseNote[]>(`/notes${suffix}`);
  }

  async createCaseNote(
    targetType: 'alert' | 'incident',
    targetId: string,
    text: string
  ): Promise<CaseNote> {
    return this.request<CaseNote>('/notes', {
      method: 'POST',
      body: JSON.stringify({ targetType, targetId, text }),
    });
  }

  async fetchDataSources(): Promise<DataSourceHealth[]> {
    return this.request<DataSourceHealth[]>('/data-sources');
  }

  // Step 2 will switch this to POST /incidents/{id}/simulate on the backend
  async simulateMitigation(
    incidentId: string,
    actionIds: MitigationActionId[]
  ): Promise<SimulationResult> {
    const snap = this.cachedSnapshot;
    if (!snap) {
      throw new Error('Snapshot not loaded yet.');
    }
    const inc = snap.incidents.find((i) => i.id === incidentId);
    if (!inc) {
      throw new Error(`Incident ${incidentId} not found.`);
    }
    const assetCriticalityMap = new Map(snap.assets.map((a) => [a.id, a.criticality]));
    return runDefensiveSimulation(inc, actionIds, snap.events, assetCriticalityMap);
  }

  // Step 3 will replace this timer with WS /api/v1/ws/live
  subscribeLiveEvents(onEvent: (event: SecurityEvent) => void): () => void {
    const snap = this.cachedSnapshot;
    if (!snap) return () => {};

    const samples = [
      {
        srcId: 'ast-wks-hr-115',
        dstId: 'ast-idp-sso-01',
        sourceSystem: 'IdP Audit',
        category: 'auth' as const,
        action: 'sso.token.refresh',
        summary: 'Routine session refresh verified for priya.nair',
        identityId: 'id-priya',
        method: 'Rule' as const,
        ml: 0.08,
        ruleId: 'TP-NORM-102',
      },
      {
        srcId: 'ast-wks-eng-208',
        dstId: 'ast-srv-api-02',
        sourceSystem: 'API Gateway',
        category: 'network' as const,
        action: 'api.request.ok',
        summary: 'Internal metrics endpoint read from engineering host',
        identityId: 'id-marcus',
        method: 'ML' as const,
        ml: 0.13,
      },
      {
        srcId: 'ast-wks-fin-104',
        dstId: 'ast-idp-dir-02',
        sourceSystem: 'Directory Audit',
        category: 'dns' as const,
        action: 'ldap.bind.read',
        summary: 'Elevated watch: directory lookup on finance workstation',
        identityId: 'id-elena',
        method: 'ML' as const,
        ml: 0.44,
      },
    ];

    const assetMap = new Map(snap.assets.map((a) => [a.id, a]));
    const identityMap = new Map(snap.identities.map((i) => [i.id, i]));

    const timer = window.setInterval(() => {
      const pick = samples[this.liveCounter % samples.length];
      const src = assetMap.get(pick.srcId);
      const dst = assetMap.get(pick.dstId);
      const idn = identityMap.get(pick.identityId);
      if (!src || !dst || !idn) return;
      const now = new Date(Date.parse(snap.generatedAt) + this.liveCounter * 4000);
      const id = `EVT-LIVE-${String(this.liveCounter++).padStart(4, '0')}`;

      onEvent({
        id,
        timestamp: now.toISOString(),
        sourceSystem: pick.sourceSystem,
        category: pick.category,
        action: pick.action,
        summary: pick.summary,
        srcAssetId: src.id,
        dstAssetId: dst.id,
        srcIp: src.ip,
        dstIp: dst.ip,
        identityId: idn.id,
        severity: pick.ml >= 0.4 ? 'medium' : 'low',
        detectionMethod: pick.method,
        ruleId: pick.ruleId,
        ruleName: pick.ruleId ? 'Baseline Monitoring Policy' : undefined,
        mlAnomalyScore: pick.ml,
        confidence: pick.ml >= 0.4 ? 0.76 : 0.89,
        threatIntelMatch: 0,
        privilegeFactor: idn.privilegeLevel === 'privileged' ? 0.35 : 0.14,
        bytesOut: 2400 + (this.liveCounter * 713) % 24000,
        tags: ['simulated-live', pick.ml >= 0.4 ? 'watch' : 'baseline'],
        rawLog: {
          ts: now.toISOString(),
          src_ip: src.ip,
          dst_ip: dst.ip,
          user: idn.username,
          event_action: pick.action,
          stream: 'simulated-ws',
          anomaly_score: pick.ml,
        },
      });
    }, 2800);

    return () => window.clearInterval(timer);
  }
}

export const tracepointService = new ApiTracepointService();
