import { createContext, useContext } from 'react';
import type { User } from './api';

export const AuthContext = createContext<{ user: User; logout: () => void; refresh: () => Promise<void> } | null>(null);

export const useAuth = () => useContext(AuthContext)!;
