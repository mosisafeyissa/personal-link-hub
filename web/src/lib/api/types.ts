export type UserRole = 'admin' | 'editor';

export interface LoginResponse {
  token: string;
  role: UserRole;
}

export interface CurrentUser {
  userId: string;
  email: string;
  role: UserRole;
}

export interface PublicUser {
  id: string;
  email: string;
  role: UserRole;
  createdAt: string;
}

export interface Profile {
  name: string;
  title: string;
  bio: string;
  photoUrl: string | null;
  contactEmail: string;
}

export type CvItemType = 'education' | 'experience' | 'skill';

export interface CvItemInput {
  type: CvItemType;
  title: string;
  place: string;
  startDate: string;
  endDate: string | null;
  description: string;
}

export interface CvItem extends CvItemInput {
  id: string;
}

export interface ProjectInput {
  title: string;
  description: string;
  url: string | null;
  imageUrl: string | null;
  position: number;
}

export interface Project extends ProjectInput {
  id: string;
}

export interface LinkItem {
  id: string;
  label: string;
  url: string;
  position: number;
  hidden: boolean;
}

export interface ContactRequest {
  name: string;
  email: string;
  message: string;
  website?: string;
}

export interface ContactResponse {
  stored: boolean;
  emailed: boolean;
}

export interface MessageRecord {
  id: string;
  name: string;
  email: string;
  message: string;
  status: 'pending' | 'sent' | 'failed';
  createdAt: string;
}

export type GroupBy = 'day' | 'link' | 'country' | 'device';

export interface ReportFilters {
  from?: string;
  to?: string;
  linkId?: string;
  country?: string;
  device?: string;
}

export interface ReportRow {
  key: string;
  label: string;
  clicks: number;
}

export interface ReportResult {
  groupBy: GroupBy;
  filters: ReportFilters;
  rows: ReportRow[];
  total: number;
}
