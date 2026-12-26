export interface ClipboardSnapshotAdapter<Snapshot> {
  snapshot(): Promise<Snapshot>;
  clear(): void;
  restore(snapshot: Snapshot): Promise<void>;
}

export async function captureSelectionWithClipboard<Snapshot>(
  clipboard: ClipboardSnapshotAdapter<Snapshot>,
  readSelection: () => Promise<string>,
): Promise<string> {
  const snapshot = await clipboard.snapshot();
  clipboard.clear();

  try {
    return await readSelection();
  } finally {
    await clipboard.restore(snapshot);
  }
}
