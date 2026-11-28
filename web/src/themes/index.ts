import type { ComponentType, ReactNode } from 'react';
import { useAuth } from '../auth';
import type { GameId } from '../types';
import { ClassicShell } from './classic/Shell';

export type ThemeId = 'classic' | 'journal';

export type Theme = {
	id: ThemeId;
	name: string;
	Shell: ComponentType<{ game: GameId; children: ReactNode }>;
	mapMode: 'dark' | 'light';
	colorScheme: 'dark' | 'light';
};

export const THEMES: Record<ThemeId, Theme> = {
	classic: { id: 'classic', name: 'Klasické', Shell: ClassicShell, mapMode: 'dark', colorScheme: 'dark' },
	journal: { id: 'journal', name: 'Cestovní deník', Shell: ClassicShell, mapMode: 'light', colorScheme: 'light' },
};

export const DEFAULT_THEME: ThemeId = 'classic';

export const themeOf = (id: string | null | undefined) => THEMES[id as ThemeId] ?? THEMES[DEFAULT_THEME];

export const useTheme = () => themeOf(useAuth().user.theme);
