import type { Scene } from '../core/types';
import { validateScene } from '../commands/dispatcher';
export function exportScene(state: Scene) {
  const copy = structuredClone(state);
  copy.teaching = null;
  copy.selection = null;
  const blob = new Blob([JSON.stringify(copy, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'ar-data-structure-lab.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export async function importScene(file: File) {
  if (file.size > 2_000_000) throw Error('檔案超過 2 MB');
  const data: unknown = JSON.parse(await file.text());
  validateScene(data);
  return data;
}
