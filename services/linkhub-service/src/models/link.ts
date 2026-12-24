export interface Link {
  id: string;
  label: string;
  url: string;
  position: number;
  hidden: boolean;
}

export interface LinkInput {
  label: string;
  url: string;
}

export type LinkUpdate = Partial<LinkInput>;

export type Direction = 'up' | 'down';
