// Minimal DB surface; expo-sqlite's SQLiteDatabase and the test adapter both satisfy it.
export type SqlParam = string | number | null;
export interface RunResult { lastInsertRowId: number; changes: number }
export interface Db {
  execAsync(sql: string): Promise<void>;
  runAsync(sql: string, ...params: SqlParam[]): Promise<RunResult>;
  getFirstAsync<T>(sql: string, ...params: SqlParam[]): Promise<T | null>;
  getAllAsync<T>(sql: string, ...params: SqlParam[]): Promise<T[]>;
  withTransactionAsync(task: () => Promise<void>): Promise<void>;
}
