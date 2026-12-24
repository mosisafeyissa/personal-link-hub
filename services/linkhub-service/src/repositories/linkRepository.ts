import { Direction, Link, LinkInput, LinkUpdate } from '../models/link';

export interface LinkRepository {
  list(visibleOnly: boolean): Promise<Link[]>;
  findById(id: string): Promise<Link | null>;
  create(input: LinkInput): Promise<Link>;
  update(id: string, input: LinkUpdate): Promise<Link | null>;
  remove(id: string): Promise<boolean>;
  move(id: string, direction: Direction): Promise<Link | null>;
  setHidden(id: string, hidden: boolean): Promise<Link | null>;
}
