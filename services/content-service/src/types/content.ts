export type Role = 'admin' | 'editor';

export interface VerifiedUser {
  userId: string;
  role: Role;
}

export interface Profile {
  name: string;
  title: string;
  bio: string;
  photoUrl: string | null;
  contactEmail: string;
}

export interface ProfileInput {
  name: string;
  title: string;
  bio: string;
  photoUrl?: string | null;
  contactEmail: string;
}

export type CvItemType = 'education' | 'experience' | 'skill';

export interface CvItem {
  id: string;
  type: CvItemType;
  title: string;
  place: string;
  startDate: string;
  endDate: string | null;
  description: string;
}

export interface CvItemInput {
  type: CvItemType;
  title: string;
  place: string;
  startDate: string;
  endDate?: string | null;
  description: string;
}

export interface Project {
  id: string;
  title: string;
  description: string;
  url: string | null;
  imageUrl: string | null;
  position: number;
}

export interface ProjectInput {
  title: string;
  description: string;
  url?: string | null;
  imageUrl?: string | null;
  position: number;
}
