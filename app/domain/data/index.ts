import type { DataAdapter } from "./adapter";
import { persistentDataAdapter } from "./persistent/adapter";

export type { DataAdapter } from "./adapter";

export function getDataAdapter(): DataAdapter {
  return persistentDataAdapter;
}
