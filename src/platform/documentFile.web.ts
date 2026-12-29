/** The parts of expo-file-system's `File` that this app uses, which has no web version. */
class DesktopFile {
  readonly name: string;

  constructor(name: string) {
    this.name = name;
  }

  get exists(): boolean {
    return window.desktop.documents.exists(this.name);
  }

  textSync(): string {
    return window.desktop.documents.read(this.name);
  }

  async text(): Promise<string> {
    return this.textSync();
  }

  writeSync(content: string): void {
    window.desktop.documents.write(this.name, content);
  }

  async write(content: string): Promise<void> {
    this.writeSync(content);
  }

  /** Always replaces the target. */
  moveSync(target: DesktopFile): void {
    window.desktop.documents.replace(this.name, target.name);
  }
}

/** A file that the app keeps on this computer. */
export function documentFile(name: string): DesktopFile {
  return new DesktopFile(name);
}
