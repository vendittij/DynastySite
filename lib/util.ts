export const combinePoints = (whole = 0, decimal = 0): number => whole + decimal / 100;

export const round2 = (n: number): number => Math.round(n * 100) / 100;

export const isTeamDefense = (id: string): boolean => /^[A-Z]{2,3}$/.test(id);
