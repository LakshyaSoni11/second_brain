
export type ContentType = "tweet" | "video" | "doc" | "link" | "tag" | "note";

export type ContentFilter = ContentType | "all";

export interface Content {
  _id: string;
  userId: string;
  type: ContentType;
  title: string;
  link?: string;
  description?: string;
  tags: string[];
  summary?: string;
  isFavorite: boolean;
  readLater?: boolean;
  image?: string;
  siteName?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface AuthUser {
  id: string;
  username: string;
  email: string;
  displayName?: string | null;
  avatar?: string | null;
  provider?: string | null;
  isVerified?: boolean;
  emailDigest?: boolean;
  calendarConnected?: boolean;
}

export interface ShareInfo {
  isShared: boolean;
  shareLink: string | null;
  slug?: string | null;
  hasPassword?: boolean;
  expiresAt?: string | null;
}

export interface ShareConfig {
  isShared?: boolean;
  slug?: string;
  password?: string;
  expiresInDays?: number;
}

export interface TagInfo {
  name: string;
  count: number;
}

export interface UserProfile {
  id: string;
  username: string;
  email: string;
  displayName?: string | null;
  avatar?: string | null;
  provider?: string | null;
  isVerified?: boolean;
  emailDigest?: boolean;
  calendarConnected?: boolean;
}

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface Collection {
  _id: string;
  userId: string;
  name: string;
  parentId?: string | null;
  itemIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface Reminder {
  _id: string;
  contentId?: string | null;
  text: string;
  dueAt: string;
  status: "pending" | "sent" | "cancelled";
  createdAt: string;
}

export interface DashboardStats {
  total: number;
  favorites: number;
  types: Record<string, number>;
  tags: TagInfo[];
}

export interface GraphNode {
  id: string;
  title: string;
  type: ContentType;
  favorite: boolean;
  tags: string[];
  link?: string;
}

export interface GraphLink {
  source: string;
  target: string;
  weight: number;
  tags: string[];
}

export interface GraphData {
  nodes: GraphNode[];
  links: GraphLink[];
  totalItems: number;
  truncated: boolean;
}

export type AgentMode = "chat" | "run";

export type AgentIcon = "bot" | "search" | "chart" | "sparkles";

export interface AgentInfo {
  id: string;
  name: string;
  description: string;
  icon: AgentIcon;
  mode: AgentMode;
  tools: string[];
}
export interface AgentToolCall {
  name: string;
  args: Record<string, unknown>;
  result?: unknown;
}

export interface AgentMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
  toolCalls?: AgentToolCall[];
}

export type AgentStreamEvent =
| {type: "start"; agentId: string}
| {type: "delta"; text: string}
| {type: "tool"; name: string; args: Record<string, unknown>; result: unknown}
| {type: "done";  content: string; toolCalls: AgentToolCall[]}
| {type: "error"; message: string};