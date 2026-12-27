/**
 * ARFF CORE — CR-002E Increment 2
 * Reproducible, zero-dependency synthetic PDF fixture builder.
 * Contains ZERO company data, ZERO real regulatory documents, ZERO malware.
 */

interface SyntheticPageSpec {
  readonly lines?: readonly string[];
  readonly includeImageXObject?: boolean;
  readonly includeExternalLinkAnnot?: string;
}

interface SyntheticPdfOptions {
  readonly pages: readonly SyntheticPageSpec[];
  readonly metadata?: {
    readonly title?: string;
    readonly author?: string;
    readonly subject?: string;
    readonly keywords?: string;
    readonly creator?: string;
    readonly producer?: string;
    readonly creationDate?: string;
    readonly modDate?: string;
  };
  /** PDF /PageLabels /Nums entries, e.g. [0, '<< /P (Cover) >>', 1, '<< /S /r >>', 3, '<< /S /D /St 1 >>'] */
  readonly pageLabelsNums?: string;
  readonly includeHarmlessOpenActionJs?: boolean;
  readonly includeEncryptDict?: boolean;
}

function escapePdfString(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

/**
 * Builds a valid PDF 1.4 byte buffer with accurate byte-offset xref table.
 */
export function buildSyntheticPdf(options: SyntheticPdfOptions): Uint8Array {
  const objects: string[] = [];
  const addObj = (body: string): number => {
    objects.push(body);
    return objects.length; // 1-based PDF object number
  };

  // Reserve catalog (1) and pages (2)
  const catalogNum = addObj('__CATALOG__');
  const pagesNum = addObj('__PAGES__');
  const fontNum = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');

  let imageXObjectNum: number | null = null;
  if (options.pages.some((p) => p.includeImageXObject)) {
    // 1x1 RGB raw pixel sample (3 bytes: FF FF FF)
    const imgStream = '\xff\xff\xff';
    imageXObjectNum = addObj(
      `<< /Type /XObject /Subtype /Image /Width 1 /Height 1 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Length ${imgStream.length} >>\nstream\n${imgStream}\nendstream`
    );
  }

  const pageNums: number[] = [];
  for (const page of options.pages) {
    const streamParts: string[] = [];
    if (page.lines && page.lines.length > 0) {
      streamParts.push('BT');
      streamParts.push('/F1 12 Tf');
      streamParts.push('72 720 Td');
      streamParts.push('16 TL');
      page.lines.forEach((line, idx) => {
        const escaped = escapePdfString(line);
        if (idx === 0) {
          streamParts.push(`(${escaped}) Tj`);
        } else {
          streamParts.push(`T* (${escaped}) Tj`);
        }
      });
      streamParts.push('ET');
    }
    if (page.includeImageXObject && imageXObjectNum !== null) {
      streamParts.push('q 100 0 0 100 72 400 cm /Im1 Do Q');
    }

    const streamData = streamParts.join('\n');
    const contentNum = addObj(
      `<< /Length ${Buffer.byteLength(streamData, 'latin1')} >>\nstream\n${streamData}\nendstream`
    );

    const resourcesParts = [`/Font << /F1 ${fontNum} 0 R >>`];
    if (page.includeImageXObject && imageXObjectNum !== null) {
      resourcesParts.push(`/XObject << /Im1 ${imageXObjectNum} 0 R >>`);
    }

    let annotsEntry = '';
    if (page.includeExternalLinkAnnot) {
      const annotNum = addObj(
        `<< /Type /Annot /Subtype /Link /Rect [72 680 250 700] /Border [0 0 0] /A << /S /URI /URI (${escapePdfString(page.includeExternalLinkAnnot)}) >> >>`
      );
      annotsEntry = ` /Annots [${annotNum} 0 R]`;
    }

    const pageNum = addObj(
      `<< /Type /Page /Parent ${pagesNum} 0 R /MediaBox [0 0 612 792] /Resources << ${resourcesParts.join(' ')} >> /Contents ${contentNum} 0 R${annotsEntry} >>`
    );
    pageNums.push(pageNum);
  }

  // Optional Info dictionary
  let infoNum: number | null = null;
  if (options.metadata) {
    const entries: string[] = [];
    const m = options.metadata;
    if (m.title !== undefined) entries.push(`/Title (${escapePdfString(m.title)})`);
    if (m.author !== undefined) entries.push(`/Author (${escapePdfString(m.author)})`);
    if (m.subject !== undefined) entries.push(`/Subject (${escapePdfString(m.subject)})`);
    if (m.keywords !== undefined) entries.push(`/Keywords (${escapePdfString(m.keywords)})`);
    if (m.creator !== undefined) entries.push(`/Creator (${escapePdfString(m.creator)})`);
    if (m.producer !== undefined) entries.push(`/Producer (${escapePdfString(m.producer)})`);
    if (m.creationDate !== undefined)
      entries.push(`/CreationDate (${escapePdfString(m.creationDate)})`);
    if (m.modDate !== undefined) entries.push(`/ModDate (${escapePdfString(m.modDate)})`);
    if (entries.length > 0) {
      infoNum = addObj(`<< ${entries.join(' ')} >>`);
    }
  }

  // Optional harmless JavaScript action dictionary (must NEVER be executed by parser)
  let openActionEntry = '';
  if (options.includeHarmlessOpenActionJs) {
    const jsNum = addObj(
      `<< /S /JavaScript /JS (globalThis.__ARFF_PDF_JS_EXECUTED__ = true;) >>`
    );
    openActionEntry = ` /OpenAction ${jsNum} 0 R`;
  }

  // Optional /Encrypt dictionary to trigger PasswordException without real secret data
  let encryptNum: number | null = null;
  if (options.includeEncryptDict) {
    const oHash = 'A'.repeat(32);
    const uHash = 'B'.repeat(32);
    encryptNum = addObj(
      `<< /Filter /Standard /V 1 /R 2 /P -4 /O (${oHash}) /U (${uHash}) >>`
    );
  }

  const pageLabelsEntry = options.pageLabelsNums
    ? ` /PageLabels << /Nums [${options.pageLabelsNums}] >>`
    : '';

  objects[catalogNum - 1] = `<< /Type /Catalog /Pages ${pagesNum} 0 R${pageLabelsEntry}${openActionEntry} >>`;
  objects[pagesNum - 1] = `<< /Type /Pages /Kids [${pageNums.map((n) => `${n} 0 R`).join(' ')}] /Count ${pageNums.length} >>`;

  // Assemble PDF with accurate byte offsets
  const chunks: Buffer[] = [];
  let offset = 0;
  const push = (text: string) => {
    const buf = Buffer.from(text, 'latin1');
    chunks.push(buf);
    offset += buf.length;
  };

  push('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n');

  const offsets: number[] = [0];
  for (let i = 0; i < objects.length; i++) {
    offsets.push(offset);
    push(`${i + 1} 0 obj\n${objects[i]}\nendobj\n`);
  }

  const xrefStart = offset;
  push(`xref\n0 ${objects.length + 1}\n`);
  push('0000000000 65535 f \n');
  for (let i = 1; i <= objects.length; i++) {
    push(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
  }

  const trailerParts = [
    `/Size ${objects.length + 1}`,
    `/Root ${catalogNum} 0 R`,
  ];
  if (infoNum !== null) trailerParts.push(`/Info ${infoNum} 0 R`);
  if (encryptNum !== null) trailerParts.push(`/Encrypt ${encryptNum} 0 R`);
  trailerParts.push(`/ID [<0123456789ABCDEF0123456789ABCDEF> <0123456789ABCDEF0123456789ABCDEF>]`);

  push(`trailer\n<< ${trailerParts.join(' ')} >>\nstartxref\n${xrefStart}\n%%EOF\n`);

  const merged = Buffer.concat(chunks);
  return new Uint8Array(merged.buffer, merged.byteOffset, merged.byteLength);
}

export function buildSinglePageNativeTextPdf(): Uint8Array {
  return buildSyntheticPdf({
    pages: [
      {
        lines: [
          'SYNTHETIC ARFF PROCEDURE DOCUMENT',
          'This fixture contains only synthetic non-sensitive text.',
          'Line three verifies deterministic ordering.',
        ],
      },
    ],
  });
}

export function buildMultiPageNativeTextPdf(pageCount = 3): Uint8Array {
  return buildSyntheticPdf({
    pages: Array.from({ length: pageCount }, (_, i) => ({
      lines: [
        `Synthetic Page ${i + 1} Heading`,
        `Synthetic body paragraph belonging strictly to physical page ${i + 1}.`,
      ],
    })),
  });
}

export function buildMetadataPdf(): Uint8Array {
  return buildSyntheticPdf({
    pages: [{ lines: ['Synthetic metadata verification content.'] }],
    metadata: {
      title: 'Synthetic Embedded PDF Title',
      author: 'Synthetic Author',
      subject: 'Extraction Contract Verification',
      keywords: 'synthetic, pdf, test',
      creator: 'SyntheticFixtureBuilder',
      producer: 'ARFF-Test-Harness',
      creationDate: 'D:20261201101500Z',
      modDate: 'D:20261215123000Z',
    },
  });
}

export function buildPageLabelPdf(): Uint8Array {
  return buildSyntheticPdf({
    pages: [
      { lines: ['Synthetic cover page text.'] },
      { lines: ['Synthetic table of contents roman i.'] },
      { lines: ['Synthetic preface roman ii.'] },
      { lines: ['Synthetic chapter one arabic page 1.'] },
      { lines: ['Synthetic chapter two arabic page 2.'] },
    ],
    // Page 1: "Cover", Page 2..3: lowercase roman (i, ii), Page 4..5: arabic starting at 1 (1, 2)
    pageLabelsNums: '0 << /P (Cover) >> 1 << /S /r >> 3 << /S /D /St 1 >>',
  });
}

export function buildEmptyPagePdf(): Uint8Array {
  return buildSyntheticPdf({
    pages: [{ lines: [] }],
  });
}

export function buildImageOnlyPdf(): Uint8Array {
  return buildSyntheticPdf({
    pages: [{ lines: [], includeImageXObject: true }],
  });
}

export function buildMixedTextImagePdf(): Uint8Array {
  return buildSyntheticPdf({
    pages: [
      {
        lines: ['Synthetic caption beside embedded raster image.'],
        includeImageXObject: true,
      },
    ],
  });
}

export function buildCorruptedPdf(): Uint8Array {
  return new Uint8Array(
    Buffer.from('%PDF-1.4\n1 0 obj\n<< /Broken [unclosed stream\nTRUNCATED_GARBAGE', 'latin1')
  );
}

export function buildPasswordProtectedPdf(): Uint8Array {
  return buildSyntheticPdf({
    pages: [{ lines: ['Synthetic encrypted placeholder text.'] }],
    includeEncryptDict: true,
  });
}

export function buildExternalResourcePdf(): Uint8Array {
  return buildSyntheticPdf({
    pages: [
      {
        lines: ['Synthetic PDF containing harmless external URI annotation.'],
        includeExternalLinkAnnot: 'https://example.invalid/arff-should-never-fetch',
      },
    ],
  });
}

export function buildEmbeddedJsPdf(): Uint8Array {
  return buildSyntheticPdf({
    pages: [
      {
        lines: ['Synthetic PDF containing harmless OpenAction JS marker.'],
      },
    ],
    includeHarmlessOpenActionJs: true,
  });
}
