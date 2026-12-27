/**
 * ARFF CORE — CR-002E Increment 4
 * Zero-dependency reproducible synthetic PPTX/OOXML fixture builder.
 * Reuses buildZipBuffer from syntheticDocxBuilder.ts (Node.js zlib + CRC-32).
 * ZERO company presentations, ZERO external downloads, ZERO real malware.
 */
import { buildZipBuffer, type ZipEntrySpec } from './syntheticDocxBuilder.ts';

const XML_HEADER = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';

const NS_DECLS =
  'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" ' +
  'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" ' +
  'xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"';

export interface SyntheticSlideSpec {
  /** Archive filename inside ppt/slides/, e.g. 'slide1.xml' or 'slide10.xml'. */
  readonly fileName: string;
  readonly relId: string;
  readonly innerShapesXml: string;
  readonly slideRelsXml?: string;
  readonly transitionXml?: string;
  readonly timingXml?: string;
}

export interface BuildPptxOptions {
  readonly slides: readonly SyntheticSlideSpec[];
  readonly contentTypesXml?: string;
  readonly rootRelsXml?: string;
  readonly presentationXml?: string;
  readonly presentationRelsXml?: string;
  readonly coreXml?: string;
  readonly appXml?: string;
  readonly extraEntries?: readonly ZipEntrySpec[];
  readonly compress?: boolean;
}

export function shapeTitleXml(id: number, text: string, phType: 'title' | 'ctrTitle' = 'title'): string {
  return `<p:sp>
    <p:nvSpPr>
      <p:cNvPr id="${id}" name="Title ${id}"/>
      <p:cNvSpPr/>
      <p:nvPr><p:ph type="${phType}"/></p:nvPr>
    </p:nvSpPr>
    <p:txBody>
      <a:bodyPr/><a:lstStyle/>
      <a:p><a:r><a:t>${text}</a:t></a:r></a:p>
    </p:txBody>
  </p:sp>`;
}

export function shapeTextBoxXml(
  id: number,
  paragraphs: ReadonlyArray<string | { text: string; list?: 'bullet' | 'number' }>
): string {
  const pXml = paragraphs
    .map((p) => {
      if (typeof p === 'string') {
        return `<a:p><a:r><a:t>${p}</a:t></a:r></a:p>`;
      }
      const pPr =
        p.list === 'bullet'
          ? '<a:pPr><a:buChar char="•"/></a:pPr>'
          : p.list === 'number'
            ? '<a:pPr><a:buAutoNum type="arabicPeriod"/></a:pPr>'
            : '';
      return `<a:p>${pPr}<a:r><a:t>${p.text}</a:t></a:r></a:p>`;
    })
    .join('');
  return `<p:sp>
    <p:nvSpPr>
      <p:cNvPr id="${id}" name="TextBox ${id}"/>
      <p:cNvSpPr txBox="1"/>
      <p:nvPr/>
    </p:nvSpPr>
    <p:txBody><a:bodyPr/><a:lstStyle/>${pXml}</p:txBody>
  </p:sp>`;
}

export function shapeTableXml(
  id: number,
  rows: ReadonlyArray<ReadonlyArray<{ text: string; gridSpan?: number; rowSpan?: number; hMerge?: boolean; vMerge?: boolean }>>
): string {
  const maxCols = Math.max(1, ...rows.map((r) => r.length));
  const gridCols = Array.from({ length: maxCols }, () => '<a:gridCol w="2000000"/>').join('');
  const rowsXml = rows
    .map((cells) => {
      const cellsXml = cells
        .map((c) => {
          const attrs = [
            c.gridSpan ? `gridSpan="${c.gridSpan}"` : '',
            c.rowSpan ? `rowSpan="${c.rowSpan}"` : '',
            c.hMerge ? 'hMerge="1"' : '',
            c.vMerge ? 'vMerge="1"' : '',
          ]
            .filter(Boolean)
            .join(' ');
          return `<a:tc${attrs ? ' ' + attrs : ''}><a:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:t>${c.text}</a:t></a:r></a:p></a:txBody></a:tc>`;
        })
        .join('');
      return `<a:tr h="370840">${cellsXml}</a:tr>`;
    })
    .join('');

  return `<p:graphicFrame>
    <p:nvGraphicFramePr>
      <p:cNvPr id="${id}" name="Table ${id}"/>
      <p:cNvGraphicFramePr/>
      <p:nvPr/>
    </p:nvGraphicFramePr>
    <a:graphic>
      <a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/table">
        <a:tbl><a:tblPr/><a:tblGrid>${gridCols}</a:tblGrid>${rowsXml}</a:tbl>
      </a:graphicData>
    </a:graphic>
  </p:graphicFrame>`;
}

export function shapePictureXml(id: number, descr?: string | null, title?: string | null): string {
  const attrs = [
    `id="${id}"`,
    `name="Picture ${id}"`,
    descr ? `descr="${descr}"` : '',
    title ? `title="${title}"` : '',
  ]
    .filter(Boolean)
    .join(' ');
  return `<p:pic>
    <p:nvPicPr><p:cNvPr ${attrs}/><p:cNvPicPr/><p:nvPr/></p:nvPicPr>
    <p:blipFill/>
    <p:spPr/>
  </p:pic>`;
}

export function shapeGraphicObjectXml(id: number, kind: 'chart' | 'diagram'): string {
  const uri =
    kind === 'chart'
      ? 'http://schemas.openxmlformats.org/drawingml/2006/chart'
      : 'http://schemas.openxmlformats.org/drawingml/2006/diagram';
  return `<p:graphicFrame>
    <p:nvGraphicFramePr><p:cNvPr id="${id}" name="${kind} ${id}"/><p:cNvGraphicFramePr/><p:nvPr/></p:nvGraphicFramePr>
    <a:graphic><a:graphicData uri="${uri}"/></a:graphic>
  </p:graphicFrame>`;
}

export function wrapSlideXml(
  innerShapesXml: string,
  opts?: { transitionXml?: string; timingXml?: string }
): string {
  return `${XML_HEADER}
<p:sld ${NS_DECLS}>
  <p:cSld>
    <p:spTree>
      <p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>
      <p:grpSpPr/>
      ${innerShapesXml}
    </p:spTree>
  </p:cSld>
  ${opts?.transitionXml ?? ''}
  ${opts?.timingXml ?? ''}
</p:sld>`;
}

export function buildNotesSlideXml(notesBody: string, includePlaceholderNoise = true): string {
  const noise = includePlaceholderNoise
    ? `<p:sp><p:nvSpPr><p:cNvPr id="4" name="Slide Number"/><p:cNvSpPr/><p:nvPr><p:ph type="sldNum"/></p:nvPr></p:nvSpPr><p:txBody><a:bodyPr/><a:p><a:r><a:t>99</a:t></a:r></a:p></p:txBody></p:sp>
       <p:sp><p:nvSpPr><p:cNvPr id="5" name="Date"/><p:cNvSpPr/><p:nvPr><p:ph type="dt"/></p:nvPr></p:nvSpPr><p:txBody><a:bodyPr/><a:p><a:r><a:t>2026-12-26</a:t></a:r></a:p></p:txBody></p:sp>`
    : '';
  return `${XML_HEADER}
<p:notes ${NS_DECLS}>
  <p:cSld>
    <p:spTree>
      <p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>
      ${noise}
      <p:sp>
        <p:nvSpPr><p:cNvPr id="3" name="Notes Placeholder"/><p:cNvSpPr/><p:nvPr><p:ph type="body" idx="1"/></p:nvPr></p:nvSpPr>
        <p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:t>${notesBody}</a:t></a:r></a:p></p:txBody>
      </p:sp>
    </p:spTree>
  </p:cSld>
</p:notes>`;
}

export function buildSlideRelsXml(
  rels: ReadonlyArray<{ id: string; type: string; target: string; targetMode?: 'External' | 'Internal' }>
): string {
  const items = rels
    .map(
      (r) =>
        `<Relationship Id="${r.id}" Type="${r.type}" Target="${r.target}"${
          r.targetMode ? ` TargetMode="${r.targetMode}"` : ''
        }/>`
    )
    .join('');
  return `${XML_HEADER}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${items}</Relationships>`;
}

export function buildPptx(opts: BuildPptxOptions): Uint8Array {
  const slideOverrides = opts.slides
    .map(
      (s) =>
        `<Override PartName="/ppt/slides/${s.fileName}" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`
    )
    .join('');

  const defaultContentTypes = `${XML_HEADER}
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>
  ${slideOverrides}
</Types>`;

  const defaultRootRels = `${XML_HEADER}
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/>
</Relationships>`;

  const presRelsItems = opts.slides
    .map(
      (s) =>
        `<Relationship Id="${s.relId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/${s.fileName}"/>`
    )
    .join('');
  const defaultPresRels = `${XML_HEADER}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${presRelsItems}</Relationships>`;

  const sldIdItems = opts.slides
    .map((s, idx) => `<p:sldId id="${256 + idx}" r:id="${s.relId}"/>`)
    .join('');
  const defaultPresXml = `${XML_HEADER}
<p:presentation ${NS_DECLS}>
  <p:sldIdLst>${sldIdItems}</p:sldIdLst>
</p:presentation>`;

  const entries: ZipEntrySpec[] = [
    { name: '[Content_Types].xml', data: opts.contentTypesXml ?? defaultContentTypes, compress: opts.compress },
    { name: '_rels/.rels', data: opts.rootRelsXml ?? defaultRootRels, compress: opts.compress },
    { name: 'ppt/presentation.xml', data: opts.presentationXml ?? defaultPresXml, compress: opts.compress },
    {
      name: 'ppt/_rels/presentation.xml.rels',
      data: opts.presentationRelsXml ?? defaultPresRels,
      compress: opts.compress,
    },
  ];

  for (const s of opts.slides) {
    entries.push({
      name: `ppt/slides/${s.fileName}`,
      data: wrapSlideXml(s.innerShapesXml, { transitionXml: s.transitionXml, timingXml: s.timingXml }),
      compress: opts.compress,
    });
    if (s.slideRelsXml) {
      entries.push({
        name: `ppt/slides/_rels/${s.fileName}.rels`,
        data: s.slideRelsXml,
        compress: opts.compress,
      });
    }
  }

  if (opts.coreXml) entries.push({ name: 'docProps/core.xml', data: opts.coreXml, compress: opts.compress });
  if (opts.appXml) entries.push({ name: 'docProps/app.xml', data: opts.appXml, compress: opts.compress });
  if (opts.extraEntries) entries.push(...opts.extraEntries);

  return buildZipBuffer(entries);
}

export function buildSingleSlidePptx(): Uint8Array {
  return buildPptx({
    slides: [
      {
        fileName: 'slide1.xml',
        relId: 'rId1',
        innerShapesXml:
          shapeTitleXml(2, 'Synthetic ARFF Overview') +
          shapeTextBoxXml(3, ['Operational readiness baseline synthetic slide text.']),
      },
    ],
  });
}

export function buildMultiSlideNonSequentialPptx(): Uint8Array {
  return buildPptx({
    slides: [
      {
        fileName: 'slide10.xml',
        relId: 'rId10',
        innerShapesXml:
          shapeTitleXml(2, 'First By Presentation Order') +
          shapeTextBoxXml(3, [
            'Opening synthetic paragraph.',
            { text: 'Bullet alpha', list: 'bullet' },
            { text: 'Bullet beta', list: 'bullet' },
          ]),
      },
      {
        fileName: 'slide2.xml',
        relId: 'rId2',
        innerShapesXml:
          shapeTitleXml(4, 'Second By Presentation Order') +
          shapeTextBoxXml(5, [
            { text: 'Step one', list: 'number' },
            { text: 'Step two', list: 'number' },
          ]) +
          shapeTextBoxXml(6, ['Secondary textbox on slide two.']),
      },
      {
        fileName: 'slide7.xml',
        relId: 'rId7',
        innerShapesXml: shapeTextBoxXml(7, ['Untitled slide three content without title placeholder.']),
      },
    ],
  });
}

export function buildRichStructuredPptx(): Uint8Array {
  return buildPptx({
    slides: [
      {
        fileName: 'slide1.xml',
        relId: 'rId1',
        innerShapesXml:
          shapeTitleXml(2, 'ARFF Briefing Synthetic') +
          shapeTextBoxXml(3, [
            'Visible slide text only.',
            { text: 'Check foam tender pressure', list: 'bullet' },
            { text: 'Verify radio channel', list: 'number' },
          ]) +
          shapeTableXml(4, [
            [{ text: 'Unit' }, { text: 'Status' }],
            [{ text: 'Crash Tender 1' }, { text: 'Ready' }],
            [{ text: 'Rescue Boat' }, { text: '' }],
          ]) +
          shapePictureXml(5, 'Runway Diagram Alt Text') +
          shapePictureXml(6, null, null),
        slideRelsXml: buildSlideRelsXml([
          {
            id: 'rIdNotes1',
            type: 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/notesSlide',
            target: '../notesSlides/notesSlide1.xml',
          },
        ]),
      },
    ],
    extraEntries: [
      {
        name: 'ppt/notesSlides/notesSlide1.xml',
        data: buildNotesSlideXml('Confidential presenter note not shown on slide.', true),
      },
    ],
    coreXml: `${XML_HEADER}
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/">
  <dc:title>Synthetic Presentation Title</dc:title>
  <dc:creator>Synthetic Presenter</dc:creator>
  <dc:subject>PPTX Extraction Test</dc:subject>
  <dc:description>Non-production synthetic presentation fixture</dc:description>
  <cp:keywords>pptx, synthetic, arff</cp:keywords>
  <cp:lastModifiedBy>Synthetic Reviewer</cp:lastModifiedBy>
  <cp:revision>4</cp:revision>
  <dc:language>en-US</dc:language>
  <dcterms:created>2026-12-01T08:00:00Z</dcterms:created>
  <dcterms:modified>2026-12-20T10:00:00Z</dcterms:modified>
</cp:coreProperties>`,
    appXml: `${XML_HEADER}<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>SyntheticPptxBuilder</Application></Properties>`,
  });
}

export function buildMergedTablePptx(): Uint8Array {
  return buildPptx({
    slides: [
      {
        fileName: 'slide1.xml',
        relId: 'rId1',
        innerShapesXml: shapeTableXml(2, [
          [{ text: 'Merged Header', gridSpan: 2 }],
          [{ text: 'Sector A', rowSpan: 2 }, { text: 'Active' }],
          [{ text: '', vMerge: true }, { text: 'Standby' }],
        ]),
      },
    ],
  });
}

export function buildUnsupportedVisualsPptx(): Uint8Array {
  return buildPptx({
    slides: [
      {
        fileName: 'slide1.xml',
        relId: 'rId1',
        innerShapesXml:
          shapeTitleXml(2, 'Visual Elements Slide') +
          shapeGraphicObjectXml(3, 'chart') +
          shapeGraphicObjectXml(4, 'diagram') +
          shapePictureXml(5, null, null) +
          `<p:grpSp><p:nvGrpSpPr><p:cNvPr id="8" name="Group"/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>${shapeTextBoxXml(9, ['Grouped text item'])}</p:grpSp>`,
        transitionXml: '<p:transition/>',
        timingXml: '<p:timing/>',
      },
    ],
    extraEntries: [
      { name: 'ppt/charts/chart1.xml', data: '<c:chartSpace/>' },
      { name: 'ppt/diagrams/data1.xml', data: '<dgm:dataModel/>' },
      { name: 'ppt/media/clip1.mp4', data: Buffer.from('FAKE_VIDEO_BYTES') },
      { name: 'ppt/media/sound1.mp3', data: Buffer.from('FAKE_AUDIO_BYTES') },
    ],
  });
}

export function buildEmptySlidePptx(): Uint8Array {
  return buildPptx({
    slides: [{ fileName: 'slide1.xml', relId: 'rId1', innerShapesXml: '' }],
  });
}

export { buildZipBuffer };
