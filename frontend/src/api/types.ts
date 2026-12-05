export type AppRole = 'ADMIN' | 'USER';

export interface UserInfo {
  email: string;
  fullName: string;
  role: AppRole;
}

export interface AuthResponse {
  accessToken: string;
  tokenType: string;
  expiresInSeconds: number;
  user: UserInfo;
}

export interface Department {
  id: number;
  name: string;
  capacity: number;
  employeeCount: number;
  availableSlots: number;
}

export interface Employee {
  employeeId: string;
  firstName: string;
  lastName: string;
  fullName: string;
  email: string;
  title: string;
  photographPath: string | null;
  departmentId: number;
  departmentName: string;
  createdAt: string;
  updatedAt: string;
}

export interface PageResult<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
  first: boolean;
  last: boolean;
  empty: boolean;
}

export interface ApiErrorBody {
  timestamp?: string;
  status?: number;
  error?: string;
  message?: string;
  path?: string;
  fieldErrors?: Record<string, string>;
}
