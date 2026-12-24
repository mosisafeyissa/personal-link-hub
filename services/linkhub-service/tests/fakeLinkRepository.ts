import { randomUUID } from 'node:crypto';
import { Direction, Link, LinkInput, LinkUpdate } from '../src/models/link';
import { LinkRepository } from '../src/repositories/linkRepository';

export class FakeLinkRepository implements LinkRepository {
  private links: Link[] = [];

  async list(visibleOnly: boolean): Promise<Link[]> {
    return this.links.filter((link) => !visibleOnly || !link.hidden).map((link) => ({ ...link }));
  }

  async findById(id: string): Promise<Link | null> {
    const link = this.links.find((item) => item.id === id);
    return link ? { ...link } : null;
  }

  async create(input: LinkInput): Promise<Link> {
    const link = { ...input, id: randomUUID(), position: this.links.length, hidden: false };
    this.links.push(link);
    return { ...link };
  }

  async update(id: string, input: LinkUpdate): Promise<Link | null> {
    const link = this.links.find((item) => item.id === id);
    if (!link) return null;
    Object.assign(link, input);
    return { ...link };
  }

  async remove(id: string): Promise<boolean> {
    const index = this.links.findIndex((item) => item.id === id);
    if (index < 0) return false;
    this.links.splice(index, 1);
    this.links.forEach((link, position) => { link.position = position; });
    return true;
  }

  async move(id: string, direction: Direction): Promise<Link | null> {
    const index = this.links.findIndex((item) => item.id === id);
    if (index < 0) return null;
    const target = index + (direction === 'up' ? -1 : 1);
    if (target >= 0 && target < this.links.length) {
      [this.links[index], this.links[target]] = [this.links[target], this.links[index]];
      this.links[index].position = index;
      this.links[target].position = target;
    }
    return this.findById(id);
  }

  async setHidden(id: string, hidden: boolean): Promise<Link | null> {
    const link = this.links.find((item) => item.id === id);
    if (!link) return null;
    link.hidden = hidden;
    return { ...link };
  }
}
