import {
  CvItem,
  CvItemInput,
  Profile,
  ProfileInput,
  Project,
  ProjectInput,
} from '../types/content';

export interface ContentRepository {
  getProfile(): Promise<Profile>;
  upsertProfile(input: ProfileInput): Promise<Profile>;

  listCvItems(): Promise<CvItem[]>;
  createCvItem(input: CvItemInput): Promise<CvItem>;
  updateCvItem(id: string, input: CvItemInput): Promise<CvItem | null>;
  deleteCvItem(id: string): Promise<boolean>;

  listProjects(): Promise<Project[]>;
  createProject(input: ProjectInput): Promise<Project>;
  updateProject(id: string, input: ProjectInput): Promise<Project | null>;
  deleteProject(id: string): Promise<boolean>;
}
