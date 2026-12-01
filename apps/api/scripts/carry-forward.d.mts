export const TABLE: string;
export function extSql(col: string): string;
export function carryForward(
  oldPath: string,
  newPath: string,
): { rows: number; carried: number; before: number; after: number };
