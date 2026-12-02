// Shapes of the data returned by the Express API

export type Role = 'user' | 'admin';

export interface User { id: number; name: string; email: string; role: Role }
export interface AdminUser extends User { created_at: string; open_assigned: number }

export interface Attachment {
  id: number; filename: string; mime: string; size: number;
  user_id: number; created_at: string; uploader: string;
}

export interface Comment {
  id: number; issue_id: number; user_id: number; body: string; created_at: string; author: string;
}

export interface Issue {
  id: number;
  issue_type: string;
  title: string;
  description: string; // sanitized HTML
  status: string;
  priority: string;
  customer_issue: string;
  environment: string;
  affects_versions: string[];
  components: string[];
  labels: string[];
  gdpr: boolean;
  gdpr_notes: string;
  release_notes: string;
  servicenow_ref: string;
  created_by: number;
  reporter_id: number;
  assignee_id: number | null;
  secondary_assignee_id: number | null;
  created_at: string;
  updated_at: string;
  creator_name: string;
  reporter_name: string;
  assignee_name: string | null;
  secondary_assignee_name: string | null;
  comments?: Comment[];
  attachments?: Attachment[];
}

export interface DashboardData {
  total: number;
  byStatus: Record<string, number>;
  assignedToMe: number;
  unassigned: number;
  users?: number; // admins only
}

export interface Meta { versions: string[]; components: string[]; labels: string[] }

export interface AuthResponse { token: string; user: User }

export interface Filters { q: string; status: string; mine: boolean }
