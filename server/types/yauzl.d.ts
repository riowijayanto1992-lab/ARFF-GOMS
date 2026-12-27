/**
 * Minimal local ambient declaration for yauzl@3.4.0 (no extra @types/yauzl dependency added).
 */
declare module 'yauzl' {
  import type { Readable } from 'node:stream';

  export interface Entry {
    fileName: string;
    compressedSize: number;
    uncompressedSize: number;
    compressionMethod: number;
    generalPurposeBitFlag: number;
    isEncrypted(): boolean;
  }

  export interface ZipFile {
    entryCount: number;
    readEntry(): void;
    openReadStream(
      entry: Entry,
      callback: (err: Error | null, stream?: Readable) => void
    ): void;
    close(): void;
    on(event: 'entry', listener: (entry: Entry) => void): this;
    on(event: 'end', listener: () => void): this;
    on(event: 'error', listener: (err: Error) => void): this;
  }

  export interface Options {
    lazyEntries?: boolean;
    decodeStrings?: boolean;
    validateEntrySizes?: boolean;
    strictFileNames?: boolean;
    autoClose?: boolean;
  }

  export function fromBuffer(
    buffer: Buffer,
    options: Options,
    callback: (err: Error | null, zipfile?: ZipFile) => void
  ): void;
}
