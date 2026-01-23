import axios, { AxiosInstance, AxiosError } from 'axios';
import type {
  ActivityItem,
  AgentConfigResponse,
  AgentConfigUpdate,
  AuthTokens,
  Headline,
  Issue,
  IssueMetrics,
  LoginCredentials,
  Meeting,
  MeetingMetrics,
  ObservabilityDashboard,
  Organization,
  Rock,
  RockMetrics,
  Scorecard,
  ScorecardEntry,
  ScorecardMetrics,
  SystemHealth,
  Team,
  Todo,
  TodoMetrics,
  User,
} from '@/types';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

class ApiClient {
  private client: AxiosInstance;
  private accessToken: string | null = null;

  constructor() {
    this.client = axios.create({
      baseURL: `${API_URL}/api/v1`,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    // Request interceptor to add auth token
    this.client.interceptors.request.use((config) => {
      if (this.accessToken) {
        config.headers.Authorization = `Bearer ${this.accessToken}`;
      }
      return config;
    });

    // Response interceptor for error handling
    this.client.interceptors.response.use(
      (response) => response,
      (error: AxiosError) => {
        if (error.response?.status === 401) {
          this.accessToken = null;
          if (typeof window !== 'undefined') {
            localStorage.removeItem('access_token');
            window.location.href = '/login';
          }
        }
        return Promise.reject(error);
      }
    );

    // Load token from localStorage on init
    if (typeof window !== 'undefined') {
      this.accessToken = localStorage.getItem('access_token');
    }
  }

  setToken(token: string) {
    this.accessToken = token;
    if (typeof window !== 'undefined') {
      localStorage.setItem('access_token', token);
    }
  }

  clearToken() {
    this.accessToken = null;
    if (typeof window !== 'undefined') {
      localStorage.removeItem('access_token');
    }
  }

  // Auth endpoints
  async login(credentials: LoginCredentials): Promise<AuthTokens> {
    const { data } = await this.client.post<AuthTokens>('/auth/login', credentials);
    this.setToken(data.access_token);
    return data;
  }

  async register(userData: {
    email: string;
    name: string;
    password: string;
    team_id: number;
    role?: string;
  }): Promise<User> {
    const { data } = await this.client.post<User>('/auth/register', userData);
    return data;
  }

  async onboard(data: {
    name: string;
    email: string;
    password: string;
    organization_name: string;
    team_name: string;
    timezone?: string;
  }): Promise<{
    user: User;
    organization_id: number;
    organization_name: string;
    team_id: number;
    team_name: string;
  }> {
    const { data: result } = await this.client.post('/auth/onboard', data);
    return result;
  }

  async logout(): Promise<void> {
    await this.client.post('/auth/logout');
    this.clearToken();
  }

  async getCurrentUser(): Promise<User> {
    const { data } = await this.client.get<User>('/auth/me');
    return data;
  }

  async forgotPassword(email: string): Promise<{ message: string; reset_token?: string }> {
    const { data } = await this.client.post<{ message: string; reset_token?: string }>(
      '/auth/forgot-password',
      { email }
    );
    return data;
  }

  async resetPassword(token: string, newPassword: string): Promise<{ message: string }> {
    const { data } = await this.client.post<{ message: string }>(
      '/auth/reset-password',
      { token, new_password: newPassword }
    );
    return data;
  }

  // Organizations
  async getOrganizations(): Promise<Organization[]> {
    const { data } = await this.client.get<Organization[]>('/organizations');
    return data;
  }

  async getOrganization(id: number): Promise<Organization> {
    const { data } = await this.client.get<Organization>(`/organizations/${id}`);
    return data;
  }

  async createOrganization(orgData: {
    name: string;
    timezone?: string;
    settings_json?: Record<string, unknown>;
  }): Promise<Organization> {
    const { data } = await this.client.post<Organization>('/organizations', orgData);
    return data;
  }

  async updateOrganization(
    id: number,
    orgData: Partial<Organization>
  ): Promise<Organization> {
    const { data } = await this.client.put<Organization>(`/organizations/${id}`, orgData);
    return data;
  }

  async deleteOrganization(id: number): Promise<void> {
    await this.client.delete(`/organizations/${id}`);
  }

  // Teams
  async getTeams(orgId?: number): Promise<Team[]> {
    const { data } = await this.client.get<Team[]>('/teams', {
      params: { org_id: orgId },
    });
    return data;
  }

  async getTeam(id: number): Promise<Team> {
    const { data } = await this.client.get<Team>(`/teams/${id}`);
    return data;
  }

  async getTeamMembers(teamId: number): Promise<User[]> {
    const { data } = await this.client.get<User[]>(`/teams/${teamId}/members`);
    return data;
  }

  async createTeam(teamData: {
    organization_id: number;
    name: string;
    meeting_day?: number;
    meeting_time?: string;
  }): Promise<Team> {
    const { data } = await this.client.post<Team>('/teams', teamData);
    return data;
  }

  async updateTeam(id: number, teamData: Partial<Team>): Promise<Team> {
    const { data } = await this.client.put<Team>(`/teams/${id}`, teamData);
    return data;
  }

  async deleteTeam(id: number): Promise<void> {
    await this.client.delete(`/teams/${id}`);
  }

  // Users
  async getUsers(teamId?: number): Promise<User[]> {
    const { data } = await this.client.get<User[]>('/users', {
      params: { team_id: teamId },
    });
    return data;
  }

  async getUser(id: number): Promise<User> {
    const { data } = await this.client.get<User>(`/users/${id}`);
    return data;
  }

  async createUser(userData: {
    team_id: number;
    email: string;
    name: string;
    password: string;
    role?: string;
    avatar_url?: string;
  }): Promise<User> {
    const { data } = await this.client.post<User>('/users', userData);
    return data;
  }

  async updateUser(id: number, userData: Partial<User> & { password?: string }): Promise<User> {
    const { data } = await this.client.put<User>(`/users/${id}`, userData);
    return data;
  }

  async deleteUser(id: number): Promise<void> {
    await this.client.delete(`/users/${id}`);
  }

  // Meetings
  async getMeetings(teamId?: number, status?: string): Promise<Meeting[]> {
    const { data } = await this.client.get<Meeting[]>('/meetings', {
      params: { team_id: teamId, status_filter: status },
    });
    return data;
  }

  async getMeeting(id: number): Promise<Meeting> {
    const { data } = await this.client.get<Meeting>(`/meetings/${id}`);
    return data;
  }

  async createMeeting(meetingData: {
    team_id: number;
    scheduled_at: string;
  }): Promise<Meeting> {
    const { data } = await this.client.post<Meeting>('/meetings', meetingData);
    return data;
  }

  async startMeeting(id: number): Promise<Meeting> {
    const { data } = await this.client.post<{ meeting: Meeting }>(
      `/meetings/${id}/start`
    );
    return data.meeting;
  }

  async advanceMeetingSection(id: number): Promise<Meeting> {
    const { data } = await this.client.post<{ meeting: Meeting }>(
      `/meetings/${id}/next-section`
    );
    return data.meeting;
  }

  async endMeeting(id: number, rating?: number): Promise<Meeting> {
    const { data } = await this.client.post<Meeting>(`/meetings/${id}/end`, null, {
      params: { rating },
    });
    return data;
  }

  async getMeetingNotes(id: number): Promise<{ notes: string }> {
    const { data } = await this.client.get<{ notes: string }>(
      `/meetings/${id}/notes`
    );
    return data;
  }

  async updateMeeting(
    id: number,
    meetingData: Partial<Meeting>
  ): Promise<Meeting> {
    const { data } = await this.client.put<Meeting>(
      `/meetings/${id}`,
      meetingData
    );
    return data;
  }

  async deleteMeeting(id: number): Promise<void> {
    await this.client.delete(`/meetings/${id}`);
  }

  // Scorecards
  async getScorecards(teamId?: number): Promise<Scorecard[]> {
    const { data } = await this.client.get<Scorecard[]>('/scorecards', {
      params: { team_id: teamId },
    });
    return data;
  }

  async getScorecard(id: number): Promise<Scorecard> {
    const { data } = await this.client.get<Scorecard>(`/scorecards/${id}`);
    return data;
  }

  async createScorecard(scorecardData: Partial<Scorecard>): Promise<Scorecard> {
    const { data } = await this.client.post<Scorecard>('/scorecards', scorecardData);
    return data;
  }

  async addScorecardEntry(
    scorecardId: number,
    entryData: { week_date: string; value: number; notes?: string }
  ): Promise<ScorecardEntry> {
    const { data } = await this.client.post<ScorecardEntry>(
      `/scorecards/${scorecardId}/entries`,
      { ...entryData, scorecard_id: scorecardId }
    );
    return data;
  }

  async updateScorecard(
    id: number,
    scorecardData: Partial<Scorecard>
  ): Promise<Scorecard> {
    const { data } = await this.client.put<Scorecard>(
      `/scorecards/${id}`,
      scorecardData
    );
    return data;
  }

  async deleteScorecard(id: number): Promise<void> {
    await this.client.delete(`/scorecards/${id}`);
  }

  async getScorecardHistory(
    id: number,
    limit?: number
  ): Promise<Scorecard & { trend?: string; avg_value?: number }> {
    const { data } = await this.client.get(`/scorecards/${id}/history`, {
      params: { limit },
    });
    return data;
  }

  // Rocks
  async getRocks(teamId?: number, quarter?: string): Promise<Rock[]> {
    const { data } = await this.client.get<Rock[]>('/rocks', {
      params: { team_id: teamId, quarter },
    });
    return data;
  }

  async getRock(id: number): Promise<Rock> {
    const { data } = await this.client.get<Rock>(`/rocks/${id}`);
    return data;
  }

  async createRock(rockData: Partial<Rock>): Promise<Rock> {
    const { data } = await this.client.post<Rock>('/rocks', rockData);
    return data;
  }

  async updateRock(id: number, rockData: Partial<Rock>): Promise<Rock> {
    const { data } = await this.client.put<Rock>(`/rocks/${id}`, rockData);
    return data;
  }

  async updateRockStatus(
    id: number,
    status: string,
    completionPercentage?: number
  ): Promise<Rock> {
    const { data } = await this.client.put<Rock>(`/rocks/${id}/status`, {
      status,
      completion_percentage: completionPercentage,
    });
    return data;
  }

  async deleteRock(id: number): Promise<void> {
    await this.client.delete(`/rocks/${id}`);
  }

  // Issues
  async getIssues(teamId?: number, status?: string): Promise<Issue[]> {
    const { data } = await this.client.get<Issue[]>('/issues', {
      params: { team_id: teamId, status_filter: status },
    });
    return data;
  }

  async getIssue(id: number): Promise<Issue> {
    const { data } = await this.client.get<Issue>(`/issues/${id}`);
    return data;
  }

  async createIssue(issueData: Partial<Issue>): Promise<Issue> {
    const { data } = await this.client.post<Issue>('/issues', issueData);
    return data;
  }

  async prioritizeIssue(id: number, priority: string, rank?: number): Promise<Issue> {
    const { data } = await this.client.put<Issue>(`/issues/${id}/prioritize`, {
      priority,
      rank,
    });
    return data;
  }

  async solveIssue(id: number, resolution: string): Promise<Issue> {
    const { data } = await this.client.post<Issue>(`/issues/${id}/solve`, {
      resolution,
    });
    return data;
  }

  async updateIssue(id: number, issueData: Partial<Issue>): Promise<Issue> {
    const { data } = await this.client.put<Issue>(`/issues/${id}`, issueData);
    return data;
  }

  async deleteIssue(id: number): Promise<void> {
    await this.client.delete(`/issues/${id}`);
  }

  // Todos
  async getTodos(assigneeId?: number, isDone?: boolean): Promise<Todo[]> {
    const { data } = await this.client.get<Todo[]>('/todos', {
      params: { assignee_id: assigneeId, is_done: isDone },
    });
    return data;
  }

  async createTodo(todoData: Partial<Todo>): Promise<Todo> {
    const { data } = await this.client.post<Todo>('/todos', todoData);
    return data;
  }

  async completeTodo(id: number, isDone: boolean = true): Promise<Todo> {
    const { data } = await this.client.put<Todo>(`/todos/${id}/complete`, {
      is_done: isDone,
    });
    return data;
  }

  async getTodo(id: number): Promise<Todo> {
    const { data } = await this.client.get<Todo>(`/todos/${id}`);
    return data;
  }

  async updateTodo(id: number, todoData: Partial<Todo>): Promise<Todo> {
    const { data } = await this.client.put<Todo>(`/todos/${id}`, todoData);
    return data;
  }

  async deleteTodo(id: number): Promise<void> {
    await this.client.delete(`/todos/${id}`);
  }

  // Headlines
  async getMeetingHeadlines(meetingId: number): Promise<Headline[]> {
    const { data } = await this.client.get<Headline[]>(
      `/meetings/${meetingId}/headlines`
    );
    return data;
  }

  async createHeadline(
    meetingId: number,
    headlineData: { type: string; content: string; user_id: number }
  ): Promise<Headline> {
    const { data } = await this.client.post<Headline>(
      `/meetings/${meetingId}/headlines`,
      { ...headlineData, meeting_id: meetingId }
    );
    return data;
  }

  // AI endpoints
  async analyzeMetrics(teamId: number, weeks?: number): Promise<unknown> {
    const { data } = await this.client.post('/ai/analyze-metrics', {
      team_id: teamId,
      weeks,
    });
    return data;
  }

  async suggestIssues(teamId: number): Promise<unknown> {
    const { data } = await this.client.post('/ai/suggest-issues', {
      team_id: teamId,
    });
    return data;
  }

  async getMeetingSummary(meetingId: number): Promise<{ summary: string }> {
    const { data } = await this.client.get<{ summary: string }>(
      `/ai/meeting-summary/${meetingId}`
    );
    return data;
  }

  async getIDSGuidance(
    issueTitle: string,
    issueDescription: string,
    phase: string
  ): Promise<{ guidance: string }> {
    const { data } = await this.client.post<{ guidance: string }>('/ai/ids-guidance', {
      issue_title: issueTitle,
      issue_description: issueDescription,
      phase,
    });
    return data;
  }

  async getAIStatus(): Promise<{
    configured_provider: string;
    anthropic_available: boolean;
    openai_available: boolean;
    gemini_available: boolean;
    is_available: boolean;
    available_providers: string[];
    message: string;
  }> {
    const { data } = await this.client.get('/ai/status');
    return data;
  }

  async getAIProviders(): Promise<{
    default_provider: string;
    available_providers: string[];
    providers: Record<
      string,
      { available: boolean; model: string; description: string }
    >;
  }> {
    const { data } = await this.client.get('/ai/providers');
    return data;
  }

  async testAgent(
    agentType: string,
    provider?: string
  ): Promise<{
    success: boolean;
    agent_type: string;
    provider: string;
    response_time_ms: number;
    response_preview: string | null;
    error_message: string | null;
    test_id: number;
  }> {
    const { data } = await this.client.post('/ai/test-agent', {
      agent_type: agentType,
      provider,
    });
    return data;
  }

  async getAgentObservabilityResults(
    limit?: number,
    agentType?: string
  ): Promise<{
    results: Array<{
      id: number;
      timestamp: string;
      agent_type: string;
      provider: string;
      success: boolean;
      response_time_ms: number;
      input_tokens?: number;
      output_tokens?: number;
      error_message?: string;
      response_preview?: string;
    }>;
    count: number;
  }> {
    const { data } = await this.client.get('/ai/observability/results', {
      params: { limit, agent_type: agentType },
    });
    return data;
  }

  async getAgentObservabilityStats(): Promise<{
    total_tests: number;
    success_rate: number;
    avg_response_time_ms: number;
    tests_by_provider: Record<string, { total: number; success: number }>;
    tests_by_agent: Record<string, { total: number; success: number }>;
  }> {
    const { data } = await this.client.get('/ai/observability/stats');
    return data;
  }

  async clearAgentObservability(): Promise<{ message: string }> {
    const { data } = await this.client.delete('/ai/observability/clear');
    return data;
  }

  // Agent Config endpoints
  async getAgentConfigs(): Promise<AgentConfigResponse[]> {
    const { data } = await this.client.get<AgentConfigResponse[]>('/agent-configs/');
    return data;
  }

  async getAgentConfig(agentType: string): Promise<AgentConfigResponse> {
    const { data } = await this.client.get<AgentConfigResponse>(`/agent-configs/${agentType}`);
    return data;
  }

  async updateAgentConfig(agentType: string, updateData: AgentConfigUpdate): Promise<AgentConfigResponse> {
    const { data } = await this.client.put<AgentConfigResponse>(`/agent-configs/${agentType}`, updateData);
    return data;
  }

  async resetAgentConfig(agentType: string): Promise<AgentConfigResponse> {
    const { data } = await this.client.post<AgentConfigResponse>(`/agent-configs/reset/${agentType}`);
    return data;
  }

  // Observability endpoints
  async getSystemHealth(): Promise<SystemHealth> {
    const { data } = await this.client.get<SystemHealth>('/observability/health');
    return data;
  }

  async getObservabilityDashboard(): Promise<ObservabilityDashboard> {
    const { data } = await this.client.get<ObservabilityDashboard>('/observability/dashboard');
    return data;
  }

  async getMeetingMetrics(): Promise<MeetingMetrics> {
    const { data } = await this.client.get<MeetingMetrics>('/observability/metrics/meetings');
    return data;
  }

  async getScorecardMetrics(): Promise<ScorecardMetrics> {
    const { data } = await this.client.get<ScorecardMetrics>('/observability/metrics/scorecards');
    return data;
  }

  async getRockMetrics(): Promise<RockMetrics> {
    const { data } = await this.client.get<RockMetrics>('/observability/metrics/rocks');
    return data;
  }

  async getIssueMetrics(): Promise<IssueMetrics> {
    const { data } = await this.client.get<IssueMetrics>('/observability/metrics/issues');
    return data;
  }

  async getTodoMetrics(): Promise<TodoMetrics> {
    const { data } = await this.client.get<TodoMetrics>('/observability/metrics/todos');
    return data;
  }

  async getRecentActivity(limit?: number): Promise<ActivityItem[]> {
    const { data } = await this.client.get<ActivityItem[]>('/observability/activity', {
      params: { limit },
    });
    return data;
  }
}

export const api = new ApiClient();
