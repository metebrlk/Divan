// API yanıtlarının istemcide kullanılan biçimleri.

export interface UserSummary {
  id: number;
  name: string;
  email?: string;
}

export interface Access {
  role_id: number;
  role_name: string;
  permissions: string[];
}

export interface RoleInfo {
  id: number;
  name: string;
  team_id: number | null;
  is_system: boolean;
  permissions: string[];
}

export interface TeamDetail {
  id: number;
  name: string;
  description: string | null;
  team_code: string | null;
  created_at: string;
  creator: UserSummary;
  members: { user_id: number; role_id: number; joined_at: string; user: UserSummary; role: { id: number; name: string } }[];
  access: Access;
}

export interface ProjectListItem {
  id: number;
  name: string;
  description: string | null;
  visibility: 'public' | 'private';
  team_id: number;
  team: { id: number; name: string };
  created_at: string;
  task_count: number;
  done_count: number;
  _count: { members: number };
  my_permissions: string[];
}

export interface TeamListItem {
  id: number;
  name: string;
  description: string | null;
  team_code: string | null;
  my_role_id: number | null;
  my_permissions: string[];
  members: { user_id: number; role_id: number; user: UserSummary; role: { id: number; name: string } }[];
  _count: { projects: number };
}

export interface Label {
  id: number;
  name: string;
  color: string | null;
}

export interface Task {
  id: number;
  project_id: number;
  parent_task_id: number | null;
  title: string;
  description: string | null;
  status: string;
  priority: string | null;
  due_date: string | null;
  started_at: string | null;
  completed_at: string | null;
  position: number | null;
  recurrence: string | null;
  next_task_id: number | null;
  /** PATCH yanıtında: tekrarlayan görev bitince açılan sonraki görev */
  next_task?: Task;
  created_at: string;
  created_by: number;
  creator: UserSummary;
  project: { id: number; name: string };
  assignees: { user_id: number; user: UserSummary }[];
  assigned_teams: { team_id: number; team: { id: number; name: string } }[];
  labels: { label_id: number; label: Label }[];
  comments: { id: number; content: string; created_at: string; user: UserSummary }[];
  _count: { comments: number };
  /** Bu görevden önce bitmesi gerekenler */
  blocked_by?: { depends_on: { id: number; title: string; status: string } }[];
  /** Bu görevi bekleyenler */
  blocking?: { task: { id: number; title: string; status: string } }[];
}

export interface Meeting {
  id: number;
  title: string;
  description: string | null;
  date: string;
  project_id: number | null;
  created_by: number;
  project: { id: number; name: string; team_id: number } | null;
  creator: UserSummary;
  participants: { user_id: number; attended: boolean; user: UserSummary }[];
  comments: { id: number; content: string; created_at: string; user: UserSummary }[];
  my_notes: string;
  _count: { comments: number };
}

export function can(access: Access | null | undefined, permission: string) {
  return !!access && (access.role_id === 1 || access.permissions.includes(permission));
}

export interface ProjectDetail {
  id: number;
  name: string;
  description: string | null;
  visibility: 'public' | 'private';
  team_id: number;
  created_by: number;
  created_at: string;
  team: { id: number; name: string };
  creator: { id: number; name: string };
  access: Access;
}

export interface ProjectMember {
  user: UserSummary;
  team_id: number;
  team_role_id: number;
  project_role_id: number;
  project_role_name: string;
  permissions: string[];
}

export interface ProjectTeam {
  id: number;
  name: string;
  role: 'owner' | 'guest';
}

export interface Attachment {
  id: number;
  file_url: string;
  uploaded_at: string;
  uploaded_by: number;
  uploader: { id: number; name: string };
}
