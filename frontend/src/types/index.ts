// API Types

export interface Organization {
  id: number;
  name: string;
  timezone: string;
  settings_json: Record<string, unknown>;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Team {
  id: number;
  organization_id: number;
  name: string;
  meeting_day: number;
  meeting_time: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface User {
  id: number;
  team_id: number;
  email: string;
  name: string;
  role: 'admin' | 'member';
  avatar_url: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export type MeetingStatus = 'scheduled' | 'in_progress' | 'completed' | 'cancelled';

export type SectionType =
  | 'segue'
  | 'scorecard'
  | 'rock_review'
  | 'headlines'
  | 'todo_review'
  | 'ids'
  | 'conclude';

export interface MeetingSection {
  id: number;
  meeting_id: number;
  section_type: SectionType;
  started_at: string | null;
  ended_at: string | null;
  duration_minutes: number;
  notes: string | null;
  data_json: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface Meeting {
  id: number;
  team_id: number;
  scheduled_at: string;
  started_at: string | null;
  ended_at: string | null;
  status: MeetingStatus;
  current_section: SectionType | null;
  rating_avg: number | null;
  notes_ai: string | null;
  settings_json: Record<string, unknown>;
  created_at: string;
  updated_at: string;
  sections: MeetingSection[];
}

export type ScorecardFrequency = 'weekly' | 'monthly' | 'quarterly';

export interface ScorecardEntry {
  id: number;
  scorecard_id: number;
  week_date: string;
  value: number;
  is_on_track: boolean;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface Scorecard {
  id: number;
  team_id: number;
  owner_id: number;
  name: string;
  description: string | null;
  target: number;
  unit: string;
  frequency: ScorecardFrequency;
  is_higher_better: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  entries: ScorecardEntry[];
}

export type RockStatus = 'on_track' | 'off_track' | 'at_risk' | 'completed' | 'dropped';

export interface Rock {
  id: number;
  team_id: number;
  owner_id: number;
  title: string;
  description: string | null;
  quarter: string;
  status: RockStatus;
  due_date: string;
  completion_percentage: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export type IssuePriority = 'low' | 'medium' | 'high';
export type IssueStatus = 'open' | 'in_progress' | 'solved' | 'dropped';

export interface Issue {
  id: number;
  team_id: number;
  created_by: number;
  title: string;
  description: string | null;
  priority: IssuePriority;
  status: IssueStatus;
  rank: number;
  resolution: string | null;
  created_at: string;
  updated_at: string;
}

export interface Todo {
  id: number;
  meeting_id: number | null;
  assignee_id: number;
  description: string;
  due_date: string;
  is_done: boolean;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export type HeadlineType = 'good_news' | 'bad_news' | 'update' | 'fyi';

export interface Headline {
  id: number;
  meeting_id: number;
  user_id: number;
  type: HeadlineType;
  content: string;
  created_at: string;
  updated_at: string;
}

// Agent Config types
export interface AgentConfigResponse {
  id: number;
  agent_type: string;
  display_name: string;
  description: string;
  system_prompt: string;
  provider: string;
  model: string;
  temperature: number;
  max_tokens: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface AgentConfigUpdate {
  system_prompt?: string;
  provider?: string;
  model?: string;
  temperature?: number;
  max_tokens?: number;
  is_active?: boolean;
}

// Auth types
export interface LoginCredentials {
  email: string;
  password: string;
}

export interface AuthTokens {
  access_token: string;
  refresh_token: string;
  token_type: string;
}

// WebSocket message types
export interface WSMessage {
  type: string;
  [key: string]: unknown;
}

export interface TimerStatus {
  section_type: string;
  duration_minutes: number;
  remaining_seconds: number;
  end_time: number;
}

// Observability types
export interface SystemHealth {
  status: string;
  version: string;
  uptime_seconds: number;
  database_connected: boolean;
  timestamp: string;
}

export interface MeetingMetrics {
  total: number;
  by_status: Record<string, number>;
  completed_this_week: number;
  completed_this_month: number;
  avg_rating: number | null;
  avg_duration_minutes: number | null;
}

export interface ScorecardMetrics {
  total: number;
  active: number;
  on_track: number;
  off_track: number;
  on_track_percentage: number;
  entries_this_week: number;
}

export interface RockMetrics {
  total: number;
  active: number;
  by_status: Record<string, number>;
  completion_rate: number;
  avg_completion_percentage: number;
}

export interface IssueMetrics {
  total: number;
  by_status: Record<string, number>;
  by_priority: Record<string, number>;
  solved_this_week: number;
  avg_resolution_time_days: number | null;
}

export interface TodoMetrics {
  total: number;
  completed: number;
  pending: number;
  overdue: number;
  completion_rate: number;
  completed_this_week: number;
}

export interface UserMetrics {
  total_users: number;
  active_users: number;
  total_teams: number;
  total_organizations: number;
}

export interface ActivityItem {
  type: string;
  description: string;
  timestamp: string;
  entity_id: number;
}

export interface ObservabilityDashboard {
  system: SystemHealth;
  meetings: MeetingMetrics;
  scorecards: ScorecardMetrics;
  rocks: RockMetrics;
  issues: IssueMetrics;
  todos: TodoMetrics;
  users: UserMetrics;
  recent_activity: ActivityItem[];
}
