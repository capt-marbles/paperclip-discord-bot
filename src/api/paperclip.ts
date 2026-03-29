import got, { Got } from 'got';

// ── Types ────────────────────────────────────────────────────────────────────

export type IssueStatus =
  | 'backlog'
  | 'todo'
  | 'in_progress'
  | 'in_review'
  | 'done'
  | 'blocked';

export type AgentStatus = 'idle' | 'running' | 'paused' | 'error';

export type ApprovalStatus = 'pending' | 'approved' | 'rejected' | 'revision_requested';

export type IssuePriority = 'low' | 'medium' | 'high' | 'critical';

export interface Company {
  id: string;
  name: string;
  slug: string;
  issuePrefix: string;
  issueCounter: number;
  budgetMonthlyCents: number;
  spentMonthlyCents: number;
  createdAt: string;
  updatedAt: string;
}

export interface Agent {
  id: string;
  companyId: string;
  name: string;
  role: string;
  title: string;
  status: AgentStatus;
  reportsTo: string | null;
  adapterType: string;
  budgetMonthlyCents: number;
  spentMonthlyCents: number;
  pauseReason: string | null;
  pausedAt: string | null;
  lastHeartbeatAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Project {
  id: string;
  companyId: string;
  name: string;
  description: string | null;
  status: string;
  createdAt: string;
  updatedAt: string;
}

export interface Issue {
  id: string;
  companyId: string;
  projectId: string | null;
  identifier: string;
  title: string;
  description: string | null;
  status: IssueStatus;
  priority: IssuePriority;
  assigneeAgentId: string | null;
  blockedReason: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface IssueComment {
  id: string;
  issueId: string;
  agentId: string | null;
  body: string;
  createdAt: string;
}

export interface Approval {
  id: string;
  companyId: string;
  issueId: string | null;
  agentId: string | null;
  identifier: string;
  title: string;
  description: string | null;
  status: ApprovalStatus;
  payload: Record<string, unknown> | null;
  confidence: number | null;
  createdAt: string;
  updatedAt: string;
}

// ── Client ───────────────────────────────────────────────────────────────────

export class PaperclipClient {
  private http: Got;
  private companyId: string;

  constructor(baseUrl: string, apiKey: string | undefined, companyId: string) {
    this.companyId = companyId;
    this.http = got.extend({
      prefixUrl: baseUrl,
      headers: {
        'Content-Type': 'application/json',
        ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
      },
      responseType: 'json',
    });
  }

  // ── Companies ──────────────────────────────────────────────────────────────

  async getCompanies(): Promise<Company[]> {
    return this.http.get('api/companies').json<Company[]>();
  }

  async getCompany(id = this.companyId): Promise<Company> {
    return this.http.get(`api/companies/${id}`).json<Company>();
  }

  // ── Agents ─────────────────────────────────────────────────────────────────

  async getAgents(): Promise<Agent[]> {
    return this.http.get(`api/companies/${this.companyId}/agents`).json<Agent[]>();
  }

  async getAgent(agentId: string): Promise<Agent> {
    return this.http.get(`api/agents/${agentId}`).json<Agent>();
  }

  async patchAgent(agentId: string, data: Partial<Pick<Agent, 'status' | 'pauseReason'>>): Promise<Agent> {
    return this.http.patch(`api/agents/${agentId}`, { json: data }).json<Agent>();
  }

  async pauseAgent(agentId: string, reason?: string): Promise<Agent> {
    return this.patchAgent(agentId, { status: 'paused', ...(reason ? { pauseReason: reason } : {}) });
  }

  async resumeAgent(agentId: string): Promise<Agent> {
    return this.patchAgent(agentId, { status: 'idle' });
  }

  // ── Projects ───────────────────────────────────────────────────────────────

  async getProjects(): Promise<Project[]> {
    return this.http.get(`api/companies/${this.companyId}/projects`).json<Project[]>();
  }

  // ── Issues ─────────────────────────────────────────────────────────────────

  async getIssues(params: {
    status?: IssueStatus;
    assigneeAgentId?: string;
    projectId?: string;
  } = {}): Promise<Issue[]> {
    const searchParams = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== undefined)
    );
    return this.http
      .get(`api/companies/${this.companyId}/issues`, { searchParams })
      .json<Issue[]>();
  }

  async getIssue(issueId: string): Promise<Issue> {
    return this.http.get(`api/issues/${issueId}`).json<Issue>();
  }

  async createIssue(data: {
    title: string;
    description?: string;
    projectId?: string;
    status?: IssueStatus;
    priority?: IssuePriority;
    assigneeAgentId?: string;
  }): Promise<Issue> {
    return this.http
      .post(`api/companies/${this.companyId}/issues`, {
        json: { status: 'todo', ...data },
      })
      .json<Issue>();
  }

  async patchIssue(issueId: string, data: {
    status?: IssueStatus;
    title?: string;
    description?: string;
    assigneeAgentId?: string;
    priority?: IssuePriority;
  }): Promise<Issue> {
    return this.http
      .patch(`api/issues/${issueId}`, { json: data })
      .json<Issue>();
  }

  async commentOnIssue(issueId: string, body: string): Promise<IssueComment> {
    return this.http
      .post(`api/issues/${issueId}/comments`, { json: { body } })
      .json<IssueComment>();
  }

  // ── Approvals ──────────────────────────────────────────────────────────────

  async getApprovals(status?: ApprovalStatus): Promise<Approval[]> {
    const searchParams = status ? { status } : {};
    return this.http
      .get(`api/companies/${this.companyId}/approvals`, { searchParams })
      .json<Approval[]>();
  }

  async getApproval(approvalId: string): Promise<Approval> {
    return this.http
      .get(`api/companies/${this.companyId}/approvals/${approvalId}`)
      .json<Approval>();
  }

  async approveApproval(approvalId: string, comment?: string): Promise<Approval> {
    return this.http
      .post(`api/companies/${this.companyId}/approvals/${approvalId}/approve`, {
        json: comment ? { comment } : {},
      })
      .json<Approval>();
  }

  async rejectApproval(approvalId: string, reason: string): Promise<Approval> {
    return this.http
      .post(`api/companies/${this.companyId}/approvals/${approvalId}/reject`, {
        json: { reason },
      })
      .json<Approval>();
  }

  async requestRevision(approvalId: string, feedback: string): Promise<Approval> {
    return this.http
      .post(`api/companies/${this.companyId}/approvals/${approvalId}/request-revision`, {
        json: { feedback },
      })
      .json<Approval>();
  }

  // ── Helpers ────────────────────────────────────────────────────────────────

  /** Find an issue by identifier (e.g. "GAM-12") or UUID */
  async resolveIssue(idOrIdentifier: string): Promise<Issue> {
    // Try UUID first
    if (idOrIdentifier.match(/^[0-9a-f-]{36}$/i)) {
      return this.getIssue(idOrIdentifier);
    }
    // Search by identifier
    const issues = await this.getIssues();
    const found = issues.find(
      (i) => i.identifier.toLowerCase() === idOrIdentifier.toLowerCase()
    );
    if (!found) throw new Error(`Issue not found: ${idOrIdentifier}`);
    return found;
  }

  /** Find an agent by name (case-insensitive prefix match) or UUID */
  async resolveAgent(nameOrId: string): Promise<Agent> {
    if (nameOrId.match(/^[0-9a-f-]{36}$/i)) {
      return this.getAgent(nameOrId);
    }
    const agents = await this.getAgents();
    const found = agents.find((a) =>
      a.name.toLowerCase().startsWith(nameOrId.toLowerCase())
    );
    if (!found) throw new Error(`Agent not found: ${nameOrId}`);
    return found;
  }
}
