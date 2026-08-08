export type Book = {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  author: string;
  date?: string;
  excerpt?: string;
};

export type AuthorWithCount = {
  id: string;
  name: string;
  count: number;
};
