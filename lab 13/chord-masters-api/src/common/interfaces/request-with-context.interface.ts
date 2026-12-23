import { AuthenticatedUser } from './authenticated-user.interface';

export interface RequestWithContext {
  method?: string;
  url?: string;
  originalUrl?: string;
  headers?: any;
  query?: any;
  params?: any;
  body?: any;
  requestId?: string;
  user?: AuthenticatedUser;
  startTime?: number;
  [key: string]: any;
}
