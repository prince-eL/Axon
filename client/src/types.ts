export type Role = 'CENTRAL_ADMIN' | 'SCHOOL_ADMIN' | 'STUDENT';
export type AccountStatus = 'PENDING' | 'ACTIVE' | 'SUSPENDED' | 'REJECTED';

export interface Profile {
  id: string;
  username: string;
  displayName: string;
  role: Role;
  school: { id: string; name: string } | null;
}

export interface Person {
  username: string;
  displayName: string;
  schoolName: string;
}

export interface BoardSummary {
  id: string;
  kind: 'GLOBAL' | 'SCHOOL' | 'PERSONAL';
  title: string;
  canRead: boolean;
  canPost: boolean;
  accessStatus: 'NONE' | 'PENDING' | 'APPROVED' | null;
}

export interface Post {
  id: string;
  body: string | null;
  isHidden: boolean;
  createdAt: string;
  author: Person;
  isMine: boolean;
  canModerate: boolean;
}

export interface ConversationSummary {
  id: string;
  subject: string;
  lastMessageAt: string;
  isUnread: boolean;
  preview: string | null;
  participants: Person[];
}

export interface Message {
  id: string;
  body: string | null;
  isHidden: boolean;
  createdAt: string;
  sender: Person;
  isMine: boolean;
}

export interface ConversationDetail {
  id: string;
  subject: string;
  participants: Person[];
  nextCursor: string | null;
  messages: Message[];
}

export interface Report {
  id: string;
  status: 'OPEN' | 'RESOLVED' | 'DISMISSED';
  reason: string;
  createdAt: string;
  reportedBy: string;
  targetType: 'post' | 'message';
  content: string | null;
  isHidden: boolean;
  author: (Person & { userId: string }) | null;
}

export interface Student {
  id: string;
  username: string;
  displayName: string;
  status: AccountStatus;
  createdAt: string;
}

export interface SchoolListing {
  id: string;
  name: string;
  district: string | null;
}
