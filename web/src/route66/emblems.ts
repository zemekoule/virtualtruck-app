const files = import.meta.glob<string>('./emblems/*.svg', { eager: true, query: '?url', import: 'default' });

export const SEAL = files['./emblems/seal.svg'];

export const emblem = (id: string) => files[`./emblems/${id.replace('pointsoi.', '')}.svg`];
