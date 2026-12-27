/**
 * ARFF CORE — CR-002E Increment 3
 * Zero-dependency reproducible synthetic DOCX/OOXML fixture builder.
 * Uses Node.js built-in zlib (DEFLATE) and pure CRC-32 to emit valid ZIP archives.
 * ZERO company data, ZERO real regulatory documents, ZERO real malware.
 */
import zlib from 'node:zlib';

export interface ZipEntrySpec {
  readonly name: string;
  readonly data: Buffer | string;
  readonly compress?: boolean;
  readonly encryptedFlag?: boolean;
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

export function buildZipBuffer(entries: readonly ZipEntrySpec[]): Uint8Array {
  const localChunks: Buffer[] = [];
  const centralChunks: Buffer[] = [];
  let offset = 0;

  for (const spec of entries) {
    const nameBuf = Buffer.from(spec.name, 'utf8');
    const rawBuf = typeof spec.data === 'string' ? Buffer.from(spec.data, 'utf8') : spec.data;
    const useDeflate = spec.compress === true;
    const baseCompBuf = useDeflate ? zlib.deflateRawSync(rawBuf, { level: 9 }) : rawBuf;
    const compBuf = spec.encryptedFlag
      ? Buffer.concat([Buffer.alloc(12, 0xaa), baseCompBuf])
      : baseCompBuf;
    const method = useDeflate ? 8 : 0;
    const flags = spec.encryptedFlag ? 0x0001 : 0x0800; // encrypted bit or UTF-8 bit
    const crc = crc32(rawBuf);

    // Local File Header (30 bytes + name)
    const lfh = Buffer.alloc(30);
    lfh.writeUInt32LE(0x04034b50, 0);
    lfh.writeUInt16LE(20, 4);
    lfh.writeUInt16LE(flags, 6);
    lfh.writeUInt16LE(method, 8);
    lfh.writeUInt16LE(0, 10);
    lfh.writeUInt16LE(0, 12);
    lfh.writeUInt32LE(crc, 14);
    lfh.writeUInt32LE(compBuf.length, 18);
    lfh.writeUInt32LE(rawBuf.length, 22);
    lfh.writeUInt16LE(nameBuf.length, 26);
    lfh.writeUInt16LE(0, 28);

    localChunks.push(lfh, nameBuf, compBuf);

    // Central Directory File Header (46 bytes + name)
    const cdfh = Buffer.alloc(46);
    cdfh.writeUInt32LE(0x02014b50, 0);
    cdfh.writeUInt16LE(20, 4);
    cdfh.writeUInt16LE(20, 6);
    cdfh.writeUInt16LE(flags, 8);
    cdfh.writeUInt16LE(method, 10);
    cdfh.writeUInt16LE(0, 12);
    cdfh.writeUInt16LE(0, 14);
    cdfh.writeUInt32LE(crc, 16);
    cdfh.writeUInt32LE(compBuf.length, 20);
    cdfh.writeUInt32LE(rawBuf.length, 24);
    cdfh.writeUInt16LE(nameBuf.length, 28);
    cdfh.writeUInt16LE(0, 30);
    cdfh.writeUInt16LE(0, 32);
    cdfh.writeUInt16LE(0, 34);
    cdfh.writeUInt16LE(0, 36);
    cdfh.writeUInt32LE(0, 38);
    cdfh.writeUInt32LE(offset, 42);

    centralChunks.push(cdfh, nameBuf);
    offset += lfh.length + nameBuf.length + compBuf.length;
  }

  const centralBuf = Buffer.concat(centralChunks);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  const merged = Buffer.concat([...localChunks, centralBuf, eocd]);
  return new Uint8Array(merged.buffer, merged.byteOffset, merged.byteLength);
}

const DEFAULT_CONTENT_TYPES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`;

const DEFAULT_ROOT_RELS = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

const DEFAULT_STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/></w:style>
  <w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:pPr><w:outlineLvl w:val="0"/></w:pPr></w:style>
  <w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:pPr><w:outlineLvl w:val="1"/></w:pPr></w:style>
</w:styles>`;

const DEFAULT_NUMBERING = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:numbering xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:abstractNum w:abstractNumId="1">
    <w:lvl w:ilvl="0"><w:numFmt w:val="decimal"/></w:lvl>
  </w:abstractNum>
  <w:abstractNum w:abstractNumId="2">
    <w:lvl w:ilvl="0"><w:numFmt w:val="bullet"/></w:lvl>
  </w:abstractNum>
  <w:num w:numId="1"><w:abstractNumId w:val="1"/></w:num>
  <w:num w:numId="2"><w:abstractNumId w:val="2"/></w:num>
</w:numbering>`;

function wrapDocument(bodyInner: string): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>${bodyInner}<w:sectPr/></w:body>
</w:document>`;
}

export function buildBasicDocx(opts: {
  bodyInner?: string;
  contentTypes?: string;
  docRels?: string;
  header1?: string;
  footer1?: string;
  coreXml?: string;
  appXml?: string;
  extraEntries?: ZipEntrySpec[];
  compress?: boolean;
}): Uint8Array {
  const entries: ZipEntrySpec[] = [
    {
      name: '[Content_Types].xml',
      data: opts.contentTypes ?? DEFAULT_CONTENT_TYPES,
      compress: opts.compress,
    },
    { name: '_rels/.rels', data: DEFAULT_ROOT_RELS, compress: opts.compress },
    { name: 'word/styles.xml', data: DEFAULT_STYLES, compress: opts.compress },
    { name: 'word/numbering.xml', data: DEFAULT_NUMBERING, compress: opts.compress },
    {
      name: 'word/document.xml',
      data: wrapDocument(
        opts.bodyInner ??
          '<w:p><w:r><w:t>Synthetic DOCX paragraph one.</w:t></w:r></w:p><w:p><w:r><w:t>Synthetic DOCX paragraph two.</w:t></w:r></w:p>'
      ),
      compress: opts.compress,
    },
  ];
  if (opts.docRels) {
    entries.push({ name: 'word/_rels/document.xml.rels', data: opts.docRels, compress: opts.compress });
  }
  if (opts.header1) {
    entries.push({ name: 'word/header1.xml', data: opts.header1, compress: opts.compress });
  }
  if (opts.footer1) {
    entries.push({ name: 'word/footer1.xml', data: opts.footer1, compress: opts.compress });
  }
  if (opts.coreXml) {
    entries.push({ name: 'docProps/core.xml', data: opts.coreXml, compress: opts.compress });
  }
  if (opts.appXml) {
    entries.push({ name: 'docProps/app.xml', data: opts.appXml, compress: opts.compress });
  }
  if (opts.extraEntries) {
    entries.push(...opts.extraEntries);
  }
  return buildZipBuffer(entries);
}

export function buildStructuredDocx(): Uint8Array {
  const body = [
    '<w:p><w:pPr><w:pStyle w:val="Title"/></w:pPr><w:r><w:t>Synthetic ARFF Manual</w:t></w:r></w:p>',
    '<w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>Scope and Purpose</w:t></w:r></w:p>',
    '<w:p><w:r><w:t>Introductory paragraph under heading one.</w:t></w:r></w:p>',
    '<w:p><w:pPr><w:pStyle w:val="Heading2"/></w:pPr><w:r><w:t>Operational Checks</w:t></w:r></w:p>',
    '<w:p><w:pPr><w:numPr><w:numId w:val="1"/></w:numPr></w:pPr><w:r><w:t>First ordered step</w:t></w:r></w:p>',
    '<w:p><w:pPr><w:numPr><w:numId w:val="1"/></w:numPr></w:pPr><w:r><w:t>Second ordered step</w:t></w:r></w:p>',
    '<w:p><w:pPr><w:numPr><w:numId w:val="2"/></w:numPr></w:pPr><w:r><w:t>Bullet item alpha</w:t></w:r></w:p>',
    '<w:p><w:pPr><w:sectPr/></w:pPr><w:r><w:t>End of first section.</w:t></w:r></w:p>',
    '<w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>Section Two Heading</w:t></w:r></w:p>',
    '<w:p><w:r><w:t>Paragraph in section two.</w:t></w:r></w:p>',
  ].join('');
  return buildBasicDocx({
    bodyInner: body,
    header1:
      '<?xml version="1.0" encoding="UTF-8"?><w:hdr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:p><w:r><w:t>SYNTHETIC HEADER</w:t></w:r></w:p></w:hdr>',
    footer1:
      '<?xml version="1.0" encoding="UTF-8"?><w:ftr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:p><w:r><w:t>SYNTHETIC FOOTER</w:t></w:r></w:p></w:ftr>',
    coreXml: `<?xml version="1.0" encoding="UTF-8"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/">
  <dc:title>Synthetic Core Title</dc:title>
  <dc:creator>Synthetic Author</dc:creator>
  <dc:subject>OOXML Extraction Test</dc:subject>
  <dc:description>Non-production synthetic fixture</dc:description>
  <cp:keywords>docx, synthetic, test</cp:keywords>
  <cp:lastModifiedBy>Synthetic Reviewer</cp:lastModifiedBy>
  <cp:revision>3</cp:revision>
  <dc:language>en-US</dc:language>
  <dcterms:created>2026-12-01T08:00:00Z</dcterms:created>
  <dcterms:modified>2026-12-10T09:30:00Z</dcterms:modified>
</cp:coreProperties>`,
    appXml: `<?xml version="1.0" encoding="UTF-8"?>
<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties">
  <Application>SyntheticDocxBuilder</Application>
</Properties>`,
  });
}

export function buildTableDocx(withMerge = false): Uint8Array {
  const row1 = withMerge
    ? '<w:tr><w:tc><w:tcPr><w:gridSpan w:val="2"/></w:tcPr><w:p><w:r><w:t>Merged Banner</w:t></w:r></w:p></w:tc></w:tr>'
    : '<w:tr><w:tc><w:p><w:r><w:t>Unit</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>Status</w:t></w:r></w:p></w:tc></w:tr>';
  const row2 =
    '<w:tr><w:tc><w:tcPr><w:vMerge w:val="restart"/></w:tcPr><w:p><w:r><w:t>Alpha</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>Ready</w:t></w:r></w:p></w:tc></w:tr>';
  return buildBasicDocx({
    bodyInner: `<w:tbl>${row1}${row2}</w:tbl>`,
  });
}
