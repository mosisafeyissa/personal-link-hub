import { randomUUID } from 'crypto';
import { ContentRepository } from '../src/repositories/contentRepository';
import {
  CvItem,
  CvItemInput,
  Profile,
  ProfileInput,
  Project,
  ProjectInput,
} from '../src/types/content';

export class FakeContentRepository implements ContentRepository {
  private profile: Profile = {
    name: '',
    title: '',
    bio: '',
    photoUrl: null,
    contactEmail: '',
  };
  private cvItems: CvItem[] = [];
  private projects: Project[] = [];

  async getProfile(): Promise<Profile> {
    return { ...this.profile };
  }

  async upsertProfile(input: ProfileInput): Promise<Profile> {
    this.profile = {
      name: input.name,
      title: input.title,
      bio: input.bio,
      photoUrl: input.photoUrl ?? null,
      contactEmail: input.contactEmail,
    };
    return { ...this.profile };
  }

  async listCvItems(): Promise<CvItem[]> {
    return this.cvItems.map((item) => ({ ...item }));
  }

  async createCvItem(input: CvItemInput): Promise<CvItem> {
    const item: CvItem = {
      id: randomUUID(),
      type: input.type,
      title: input.title,
      place: input.place,
      startDate: input.startDate,
      endDate: input.endDate ?? null,
      description: input.description,
    };
    this.cvItems.push(item);
    return { ...item };
  }

  async updateCvItem(id: string, input: CvItemInput): Promise<CvItem | null> {
    const index = this.cvItems.findIndex((item) => item.id === id);
    if (index === -1) {
      return null;
    }

    const updated: CvItem = {
      id,
      type: input.type,
      title: input.title,
      place: input.place,
      startDate: input.startDate,
      endDate: input.endDate ?? null,
      description: input.description,
    };
    this.cvItems[index] = updated;
    return { ...updated };
  }

  async deleteCvItem(id: string): Promise<boolean> {
    const initialLength = this.cvItems.length;
    this.cvItems = this.cvItems.filter((item) => item.id !== id);
    return this.cvItems.length < initialLength;
  }

  async listProjects(): Promise<Project[]> {
    return this.projects
      .map((project) => ({ ...project }))
      .sort((a, b) => a.position - b.position);
  }

  async createProject(input: ProjectInput): Promise<Project> {
    const project: Project = {
      id: randomUUID(),
      title: input.title,
      description: input.description,
      url: input.url ?? null,
      imageUrl: input.imageUrl ?? null,
      position: input.position,
    };
    this.projects.push(project);
    return { ...project };
  }

  async updateProject(id: string, input: ProjectInput): Promise<Project | null> {
    const index = this.projects.findIndex((project) => project.id === id);
    if (index === -1) {
      return null;
    }

    const updated: Project = {
      id,
      title: input.title,
      description: input.description,
      url: input.url ?? null,
      imageUrl: input.imageUrl ?? null,
      position: input.position,
    };
    this.projects[index] = updated;
    return { ...updated };
  }

  async deleteProject(id: string): Promise<boolean> {
    const initialLength = this.projects.length;
    this.projects = this.projects.filter((project) => project.id !== id);
    return this.projects.length < initialLength;
  }
}
