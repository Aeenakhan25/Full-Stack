import { Role } from '../constants';

export interface AuthenticatedUser {
  id: number;
  email: string;
  firstName?: string;
  lastName?: string;
  role: Role;
}
