import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, ShieldAlert, X } from 'lucide-react';
import type { RegulatoryCategory } from '../../../shared/knowledgeTypes.ts';
import { REGULATORY_CATEGORY_OPTIONS, regulatoryCategoryLabel } from '../../../shared/knowledgeTypes.ts';
import {
  CONFIDENTIALITY_DRAFT_NOTICE,
  CONFIDENTIALITY_LEVEL_OPTIONS,
  DOCUMENT_GROUPS,
  LEGACY_CATEGORY_TO_GROUP,
  getDocumentGroup,
  getSubCategoryLabel,
  isConfidentialRestricted,
  type ConfidentialityLevel,
  type DocumentGroupCode,
} from '../../../shared/documentTaxonomy.ts';

export interface RegulatoryRegistrationPayload {
  documentNumber: string;
  documentTitle: string;
  documentType: string;
  issuingAuthority: string;
  publicationDate: string;
  effectiveDate: string;
  expirationDate?: string | null;
  versionNumber: string;
  language: 'id' | 'en' | 'bilingual';
  regulatoryCategory: RegulatoryCategory;
  operationalDomain: string;
  sourceReference: string;
  contentText: string;
  originalFileName?: string;
  isRestricted: boolean;
  documentGroup?: DocumentGroupCode | null;
  subCategory?: string | null;
  jurisdiction?: string | null;
  enactmentDate?: string | null;
  revisionNumber?: string | null;
  amendmentNumber?: string | null;
  confidentialityLevel?: ConfidentialityLevel | null;
  documentOwner?: string | null;
  accountableUnit?: string | null;
  parentRegulationRef?: string | null;
  pageCount?: number | null;
}

interface RegisterRegulatoryModalProps {
  open: boolean;
  saving: boolean;
  onClose: () => void;
  onSubmit: (payload: RegulatoryRegistrationPayload) => Promise<boolean>;
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

type SectionKey =
  | 'identity'
  | 'classification'
  | 'issuance'
  | 'versioning'
  | 'confidentiality'
  | 'relationships'
  | 'attachment'
  | 'summary';

const SECTION_TITLES: { key: SectionKey; number: number; title: string; subtitle: string }[] = [
  { key: 'identity', number: 1, title: 'Identitas Dokumen', subtitle: 'Nomor, judul, jenis, dan domain operasional.' },
  { key: 'classification', number: 2, title: 'Klasifikasi Dokumen', subtitle: '7 kelompok resmi, subkategori, dan kategori kompatibilitas.' },
  { key: 'issuance', number: 3, title: 'Informasi Penerbitan', subtitle: 'Instansi penerbit, yurisdiksi, tanggal, dan sumber resmi.' },
  { key: 'versioning', number: 4, title: 'Versi dan Keberlakuan', subtitle: 'Versi, revisi, amandemen, serta masa berlaku dokumen.' },
  { key: 'confidentiality', number: 5, title: 'Kerahasiaan dan Kepemilikan', subtitle: 'Tingkat kerahasiaan (draf kebijakan), pemilik, dan unit akuntabel.' },
  { key: 'relationships', number: 6, title: 'Hubungan Dokumen', subtitle: 'Rujukan regulasi induk dan keterkaitan hierarkis.' },
  { key: 'attachment', number: 7, title: 'Lampiran Dokumen', subtitle: 'Ekstrak teks terindeks dan catatan penyimpanan berkas.' },
  { key: 'summary', number: 8, title: 'Ringkasan dan Konfirmasi', subtitle: 'Periksa kembali kelengkapan sebelum disimpan sebagai Draf.' },
];

export function RegisterRegulatoryModal({
  open,
  saving,
  onClose,
  onSubmit,
}: RegisterRegulatoryModalProps) {
  const [expanded, setExpanded] = useState<Record<SectionKey, boolean>>({
    identity: true,
    classification: true,
    issuance: true,
    versioning: false,
    confidentiality: false,
    relationships: false,
    attachment: true,
    summary: true,
  });

  const [documentNumber, setDocumentNumber] = useState('');
  const [documentTitle, setDocumentTitle] = useState('');
  const [documentType, setDocumentType] = useState('Peraturan');
  const [operationalDomain, setOperationalDomain] = useState('ARFF / PKP-PK');
  const [language, setLanguage] = useState<'id' | 'en' | 'bilingual'>('id');

  const [documentGroup, setDocumentGroup] = useState<DocumentGroupCode | ''>('NAT');
  const [subCategory, setSubCategory] = useState<string>('manual_of_standard');
  const [regulatoryCategory, setRegulatoryCategory] = useState<RegulatoryCategory>(
    'regulasi_teknis_penerbangan'
  );

  const [issuingAuthority, setIssuingAuthority] = useState('');
  const [jurisdiction, setJurisdiction] = useState('');
  const [publicationDate, setPublicationDate] = useState(todayIso());
  const [enactmentDate, setEnactmentDate] = useState('');
  const [sourceReference, setSourceReference] = useState('');

  const [versionNumber, setVersionNumber] = useState('1.0');
  const [revisionNumber, setRevisionNumber] = useState('');
  const [amendmentNumber, setAmendmentNumber] = useState('');
  const [effectiveDate, setEffectiveDate] = useState(todayIso());
  const [expirationDate, setExpirationDate] = useState('');
  const [pageCount, setPageCount] = useState('');

  const [confidentialityLevel, setConfidentialityLevel] = useState<ConfidentialityLevel | ''>('');
  const [isRestricted, setIsRestricted] = useState(false);
  const [documentOwner, setDocumentOwner] = useState('');
  const [accountableUnit, setAccountableUnit] = useState('');

  const [parentRegulationRef, setParentRegulationRef] = useState('');
  const [originalFileName, setOriginalFileName] = useState('');
  const [contentText, setContentText] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  const activeGroupDef = useMemo(() => getDocumentGroup(documentGroup || undefined), [documentGroup]);
  const effectiveRestricted = isRestricted || isConfidentialRestricted(confidentialityLevel || null);

  if (!open) return null;

  const toggleSection = (key: SectionKey) => {
    setExpanded((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleGroupChange = (nextGroup: DocumentGroupCode | '') => {
    setDocumentGroup(nextGroup);
    if (!nextGroup) {
      setSubCategory('');
      return;
    }
    const def = getDocumentGroup(nextGroup);
    if (def) {
      const firstSub = def.subCategories[0];
      setSubCategory(firstSub?.value ?? '');
      setRegulatoryCategory(firstSub?.legacyCategory ?? def.defaultLegacyCategory);
    }
  };

  const handleSubCategoryChange = (nextSub: string) => {
    setSubCategory(nextSub);
    const match = activeGroupDef?.subCategories.find((s) => s.value === nextSub);
    if (match) {
      setRegulatoryCategory(match.legacyCategory);
    }
  };

  const handleLegacyCategoryChange = (nextCat: RegulatoryCategory) => {
    setRegulatoryCategory(nextCat);
    const mapped = LEGACY_CATEGORY_TO_GROUP[nextCat];
    if (mapped && !documentGroup) {
      setDocumentGroup(mapped.group);
      setSubCategory(mapped.defaultSubCategory);
    }
  };

  const handleConfidentialityChange = (nextLevel: ConfidentialityLevel | '') => {
    setConfidentialityLevel(nextLevel);
    if (isConfidentialRestricted(nextLevel || null)) {
      setIsRestricted(true);
    }
  };

  const resetForm = () => {
    setDocumentNumber('');
    setDocumentTitle('');
    setDocumentType('Peraturan');
    setOperationalDomain('ARFF / PKP-PK');
    setLanguage('id');
    setDocumentGroup('NAT');
    setSubCategory('manual_of_standard');
    setRegulatoryCategory('regulasi_teknis_penerbangan');
    setIssuingAuthority('');
    setJurisdiction('');
    setPublicationDate(todayIso());
    setEnactmentDate('');
    setSourceReference('');
    setVersionNumber('1.0');
    setRevisionNumber('');
    setAmendmentNumber('');
    setEffectiveDate(todayIso());
    setExpirationDate('');
    setPageCount('');
    setConfidentialityLevel('');
    setIsRestricted(false);
    setDocumentOwner('');
    setAccountableUnit('');
    setParentRegulationRef('');
    setOriginalFileName('');
    setContentText('');
    setConfirmed(false);
    setValidationError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);

    if (!documentNumber.trim() || !documentTitle.trim() || !issuingAuthority.trim() || !sourceReference.trim()) {
      setValidationError('Mohon lengkapi seluruh bidang wajib bertanda (*).');
      setExpanded((prev) => ({ ...prev, identity: true, issuance: true }));
      return;
    }
    if (contentText.trim().length < 10) {
      setValidationError('Isi atau ekstrak teks regulasi minimal 10 karakter.');
      setExpanded((prev) => ({ ...prev, attachment: true }));
      return;
    }
    if (!confirmed) {
      setValidationError('Centang konfirmasi pemeriksaan data sebelum menyimpan dokumen sebagai Draf.');
      setExpanded((prev) => ({ ...prev, summary: true }));
      return;
    }

    const parsedPages = pageCount.trim() ? Number(pageCount.trim()) : null;
    if (parsedPages !== null && (!Number.isInteger(parsedPages) || parsedPages < 1)) {
      setValidationError('Jumlah halaman harus berupa bilangan bulat positif.');
      setExpanded((prev) => ({ ...prev, versioning: true }));
      return;
    }

    const ok = await onSubmit({
      documentNumber: documentNumber.trim(),
      documentTitle: documentTitle.trim(),
      documentType: documentType.trim() || 'Peraturan',
      issuingAuthority: issuingAuthority.trim(),
      publicationDate,
      effectiveDate,
      expirationDate: expirationDate || null,
      versionNumber: versionNumber.trim() || '1.0',
      language,
      regulatoryCategory,
      operationalDomain: operationalDomain.trim() || 'ARFF / PKP-PK',
      sourceReference: sourceReference.trim(),
      contentText: contentText.trim(),
      originalFileName: originalFileName.trim() || undefined,
      isRestricted: effectiveRestricted,
      documentGroup: documentGroup || null,
      subCategory: subCategory || null,
      jurisdiction: jurisdiction.trim() || null,
      enactmentDate: enactmentDate || null,
      revisionNumber: revisionNumber.trim() || null,
      amendmentNumber: amendmentNumber.trim() || null,
      confidentialityLevel: confidentialityLevel || null,
      documentOwner: documentOwner.trim() || null,
      accountableUnit: accountableUnit.trim() || null,
      parentRegulationRef: parentRegulationRef.trim() || null,
      pageCount: parsedPages,
    });

    if (ok) {
      resetForm();
      onClose();
    }
  };

  const renderSectionHeader = (key: SectionKey) => {
    const meta = SECTION_TITLES.find((s) => s.key === key)!;
    const isOpen = expanded[key];
    return (
      <button
        type="button"
        onClick={() => toggleSection(key)}
        aria-expanded={isOpen}
        className="flex w-full items-center justify-between gap-3 rounded-lg bg-[#F5F7FA] px-3.5 py-2.5 text-left transition-colors hover:bg-[#EEF2F6]"
      >
        <div className="min-w-0">
          <p className="text-xs font-semibold text-[#0B1F3A]">
            {meta.number}. {meta.title}
          </p>
          <p className="text-[11px] text-[#667085]">{meta.subtitle}</p>
        </div>
        {isOpen ? (
          <ChevronUp className="h-4 w-4 shrink-0 text-[#475467]" aria-hidden="true" />
        ) : (
          <ChevronDown className="h-4 w-4 shrink-0 text-[#475467]" aria-hidden="true" />
        )}
      </button>
    );
  };

  const inputCls =
    'w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs text-[#101828] placeholder:text-[#667085] focus:border-[#008B8B] focus:outline-none';
  const labelCls = 'mb-1 block text-[11px] font-medium text-[#344054]';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--color-brand-primary-deep)]/45 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="register-regulatory-title"
    >
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col rounded-2xl border border-[#E2E8F0] bg-white shadow-xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#E2E8F0] px-6 py-4">
          <div>
            <h3
              id="register-regulatory-title"
              className="font-display text-base font-bold text-[var(--color-brand-primary)]"
            >
              Registrasi Dokumen Regulasi Baru
            </h3>
            <p className="mt-0.5 text-[11px] text-[#667085]">
              Form terstruktur 8 bagian sesuai taksonomi dokumen ARFF SAGE (CR-002B). Bidang bertanda{' '}
              <span className="font-semibold text-[#DC2626]">*</span> wajib diisi.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal registrasi regulasi"
            className="rounded-lg p-1.5 text-[#667085] transition-colors hover:bg-[#F5F7FA] hover:text-[#101828]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 space-y-3 overflow-y-auto px-6 py-4 text-xs">
            {validationError && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
                {validationError}
              </div>
            )}

            {/* Section 1: Identitas Dokumen */}
            <div className="space-y-3 rounded-xl border border-[#E2E8F0] p-2.5">
              {renderSectionHeader('identity')}
              {expanded.identity && (
                <div className="grid grid-cols-1 gap-3 px-1.5 pb-1.5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="reg-doc-number" className={labelCls}>
                      Nomor Dokumen <span className="text-[#DC2626]">*</span>
                    </label>
                    <input
                      id="reg-doc-number"
                      required
                      placeholder="Mis. KP 205 / 2023"
                      value={documentNumber}
                      onChange={(e) => setDocumentNumber(e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label htmlFor="reg-doc-type" className={labelCls}>
                      Jenis Dokumen <span className="text-[#DC2626]">*</span>
                    </label>
                    <input
                      id="reg-doc-type"
                      required
                      placeholder="Mis. Peraturan / Annex / SOP"
                      value={documentType}
                      onChange={(e) => setDocumentType(e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="reg-doc-title" className={labelCls}>
                      Judul Resmi Dokumen <span className="text-[#DC2626]">*</span>
                    </label>
                    <input
                      id="reg-doc-title"
                      required
                      placeholder="Masukkan judul lengkap sesuai dokumen resmi"
                      value={documentTitle}
                      onChange={(e) => setDocumentTitle(e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label htmlFor="reg-domain" className={labelCls}>
                      Domain Operasional <span className="text-[#DC2626]">*</span>
                    </label>
                    <input
                      id="reg-domain"
                      required
                      placeholder="Mis. ARFF / PKP-PK"
                      value={operationalDomain}
                      onChange={(e) => setOperationalDomain(e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label htmlFor="reg-lang" className={labelCls}>
                      Bahasa Dokumen <span className="text-[#DC2626]">*</span>
                    </label>
                    <select
                      id="reg-lang"
                      value={language}
                      onChange={(e) => setLanguage(e.target.value as 'id' | 'en' | 'bilingual')}
                      className={inputCls}
                    >
                      <option value="id">Bahasa Indonesia</option>
                      <option value="en">Bahasa Inggris</option>
                      <option value="bilingual">Dwibahasa (ID / EN)</option>
                    </select>
                  </div>
                </div>
              )}
            </div>

            {/* Section 2: Klasifikasi Dokumen */}
            <div className="space-y-3 rounded-xl border border-[#E2E8F0] p-2.5">
              {renderSectionHeader('classification')}
              {expanded.classification && (
                <div className="grid grid-cols-1 gap-3 px-1.5 pb-1.5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="reg-group" className={labelCls}>
                      Kelompok Dokumen (7 Grup Resmi) <span className="text-[#667085]">(Opsional)</span>
                    </label>
                    <select
                      id="reg-group"
                      value={documentGroup}
                      onChange={(e) => handleGroupChange(e.target.value as DocumentGroupCode | '')}
                      className={inputCls}
                    >
                      <option value="">Belum ditetapkan</option>
                      {DOCUMENT_GROUPS.map((g) => (
                        <option key={g.code} value={g.code}>
                          {g.shortLabel}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="reg-subcategory" className={labelCls}>
                      Subkategori <span className="text-[#667085]">(Opsional)</span>
                    </label>
                    <select
                      id="reg-subcategory"
                      value={subCategory}
                      disabled={!activeGroupDef}
                      onChange={(e) => handleSubCategoryChange(e.target.value)}
                      className={`${inputCls} disabled:bg-[#F5F7FA] disabled:text-[#667085]`}
                    >
                      <option value="">
                        {activeGroupDef ? 'Pilih subkategori...' : 'Pilih kelompok terlebih dahulu'}
                      </option>
                      {activeGroupDef?.subCategories.map((s) => (
                        <option key={s.value} value={s.value}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="reg-legacy-cat" className={labelCls}>
                      Kategori Kompatibilitas Sistem <span className="text-[#DC2626]">*</span>
                    </label>
                    <select
                      id="reg-legacy-cat"
                      value={regulatoryCategory}
                      onChange={(e) => handleLegacyCategoryChange(e.target.value as RegulatoryCategory)}
                      className={inputCls}
                    >
                      {REGULATORY_CATEGORY_OPTIONS.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                    <p className="mt-1 text-[11px] text-[#667085]">
                      Terhubung otomatis dengan kelompok &amp; subkategori untuk menjaga kompatibilitas data eksisting.
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Section 3: Informasi Penerbitan */}
            <div className="space-y-3 rounded-xl border border-[#E2E8F0] p-2.5">
              {renderSectionHeader('issuance')}
              {expanded.issuance && (
                <div className="grid grid-cols-1 gap-3 px-1.5 pb-1.5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="reg-authority" className={labelCls}>
                      Instansi / Otoritas Penerbit <span className="text-[#DC2626]">*</span>
                    </label>
                    <input
                      id="reg-authority"
                      required
                      placeholder="Mis. DJPU Kemenhub / ICAO / PT API"
                      value={issuingAuthority}
                      onChange={(e) => setIssuingAuthority(e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label htmlFor="reg-jurisdiction" className={labelCls}>
                      Yurisdiksi <span className="text-[#667085]">(Opsional)</span>
                    </label>
                    <input
                      id="reg-jurisdiction"
                      placeholder="Mis. Internasional / Nasional / CGK"
                      value={jurisdiction}
                      onChange={(e) => setJurisdiction(e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label htmlFor="reg-pub-date" className={labelCls}>
                      Tanggal Terbit <span className="text-[#DC2626]">*</span>
                    </label>
                    <input
                      id="reg-pub-date"
                      type="date"
                      required
                      value={publicationDate}
                      onChange={(e) => setPublicationDate(e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label htmlFor="reg-enact-date" className={labelCls}>
                      Tanggal Penetapan <span className="text-[#667085]">(Opsional)</span>
                    </label>
                    <input
                      id="reg-enact-date"
                      type="date"
                      value={enactmentDate}
                      onChange={(e) => setEnactmentDate(e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="reg-source" className={labelCls}>
                      Referensi Sumber Resmi <span className="text-[#DC2626]">*</span>
                    </label>
                    <input
                      id="reg-source"
                      required
                      placeholder="Mis. JDIH Kemenhub / Portal Resmi ICAO / Arsip Legal API"
                      value={sourceReference}
                      onChange={(e) => setSourceReference(e.target.value)}
                      className={inputCls}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Section 4: Versi dan Keberlakuan */}
            <div className="space-y-3 rounded-xl border border-[#E2E8F0] p-2.5">
              {renderSectionHeader('versioning')}
              {expanded.versioning && (
                <div className="grid grid-cols-1 gap-3 px-1.5 pb-1.5 sm:grid-cols-3">
                  <div>
                    <label htmlFor="reg-version" className={labelCls}>
                      Nomor Versi <span className="text-[#DC2626]">*</span>
                    </label>
                    <input
                      id="reg-version"
                      required
                      placeholder="Mis. 1.0"
                      value={versionNumber}
                      onChange={(e) => setVersionNumber(e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label htmlFor="reg-revision" className={labelCls}>
                      Nomor Revisi <span className="text-[#667085]">(Opsional)</span>
                    </label>
                    <input
                      id="reg-revision"
                      placeholder="Mis. Rev. 02"
                      value={revisionNumber}
                      onChange={(e) => setRevisionNumber(e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label htmlFor="reg-amendment" className={labelCls}>
                      Nomor Amandemen <span className="text-[#667085]">(Opsional)</span>
                    </label>
                    <input
                      id="reg-amendment"
                      placeholder="Mis. Amdt. 18"
                      value={amendmentNumber}
                      onChange={(e) => setAmendmentNumber(e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label htmlFor="reg-eff-date" className={labelCls}>
                      Tanggal Efektif <span className="text-[#DC2626]">*</span>
                    </label>
                    <input
                      id="reg-eff-date"
                      type="date"
                      required
                      value={effectiveDate}
                      onChange={(e) => setEffectiveDate(e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label htmlFor="reg-exp-date" className={labelCls}>
                      Tanggal Berakhir <span className="text-[#667085]">(Opsional)</span>
                    </label>
                    <input
                      id="reg-exp-date"
                      type="date"
                      value={expirationDate}
                      onChange={(e) => setExpirationDate(e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label htmlFor="reg-pages" className={labelCls}>
                      Jumlah Halaman <span className="text-[#667085]">(Opsional)</span>
                    </label>
                    <input
                      id="reg-pages"
                      type="number"
                      min={1}
                      placeholder="Mis. 42"
                      value={pageCount}
                      onChange={(e) => setPageCount(e.target.value)}
                      className={inputCls}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Section 5: Kerahasiaan dan Kepemilikan */}
            <div className="space-y-3 rounded-xl border border-[#E2E8F0] p-2.5">
              {renderSectionHeader('confidentiality')}
              {expanded.confidentiality && (
                <div className="space-y-3 px-1.5 pb-1.5">
                  <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-[11px] leading-relaxed text-amber-900">
                    <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]" aria-hidden="true" />
                    <p>{CONFIDENTIALITY_DRAFT_NOTICE}</p>
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <label htmlFor="reg-confidentiality" className={labelCls}>
                        Tingkat Kerahasiaan <span className="text-[#667085]">(Opsional — Draf Kebijakan)</span>
                      </label>
                      <select
                        id="reg-confidentiality"
                        value={confidentialityLevel}
                        onChange={(e) =>
                          handleConfidentialityChange(e.target.value as ConfidentialityLevel | '')
                        }
                        className={inputCls}
                      >
                        <option value="">Belum Diklasifikasikan</option>
                        {CONFIDENTIALITY_LEVEL_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label} — {opt.description}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="reg-owner" className={labelCls}>
                        Pemilik Dokumen <span className="text-[#667085]">(Opsional)</span>
                      </label>
                      <input
                        id="reg-owner"
                        placeholder="Mis. ARFF Manager CGK"
                        value={documentOwner}
                        onChange={(e) => setDocumentOwner(e.target.value)}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label htmlFor="reg-unit" className={labelCls}>
                        Unit Akuntabel <span className="text-[#667085]">(Opsional)</span>
                      </label>
                      <input
                        id="reg-unit"
                        placeholder="Mis. Divisi PKP-PK / Keselamatan"
                        value={accountableUnit}
                        onChange={(e) => setAccountableUnit(e.target.value)}
                        className={inputCls}
                      />
                    </div>
                  </div>
                  <label className="inline-flex items-center gap-2 text-xs text-[#344054]">
                    <input
                      type="checkbox"
                      checked={effectiveRestricted}
                      disabled={isConfidentialRestricted(confidentialityLevel || null)}
                      onChange={(e) => setIsRestricted(e.target.checked)}
                    />
                    <span>
                      Tandai sebagai Dokumen Terbatas (hanya peran dengan izin pembaruan dokumen).
                      {isConfidentialRestricted(confidentialityLevel || null)
                        ? ' Dikunci aktif otomatis untuk L3 / L4.'
                        : ''}
                    </span>
                  </label>
                </div>
              )}
            </div>

            {/* Section 6: Hubungan Dokumen */}
            <div className="space-y-3 rounded-xl border border-[#E2E8F0] p-2.5">
              {renderSectionHeader('relationships')}
              {expanded.relationships && (
                <div className="px-1.5 pb-1.5">
                  <label htmlFor="reg-parent-ref" className={labelCls}>
                    Referensi Regulasi Induk <span className="text-[#667085]">(Opsional)</span>
                  </label>
                  <input
                    id="reg-parent-ref"
                    placeholder="Mis. UU No. 1 Tahun 2009 / ICAO Annex 14 Vol. I"
                    value={parentRegulationRef}
                    onChange={(e) => setParentRegulationRef(e.target.value)}
                    className={inputCls}
                  />
                  <p className="mt-1 text-[11px] text-[#667085]">
                    Relasi struktural antar dokumen (Menggantikan, Mengubah, Mencabut, Merujuk)
                    dapat ditautkan setelah dokumen tersimpan melalui menu Kelola.
                  </p>
                </div>
              )}
            </div>

            {/* Section 7: Lampiran Dokumen */}
            <div className="space-y-3 rounded-xl border border-[#E2E8F0] p-2.5">
              {renderSectionHeader('attachment')}
              {expanded.attachment && (
                <div className="space-y-3 px-1.5 pb-1.5">
                  <div className="rounded-lg border border-[#E2E8F0] bg-[#F5F7FA]/80 p-3 text-[11px] leading-relaxed text-[#475467]">
                    Unggahan berkas biner regulasi melalui Firebase Storage menunggu aktivasi aturan
                    penyimpanan manual serta integrasi pemindaian malware (CR-002D). Saat ini
                    silakan masukkan metadata berkas acuan dan ekstrak teks resmi untuk keperluan
                    pengindeksan dan pemeriksaan integritas SHA-256.
                  </div>
                  <div>
                    <label htmlFor="reg-filename" className={labelCls}>
                      Nama Berkas Acuan <span className="text-[#667085]">(Opsional)</span>
                    </label>
                    <input
                      id="reg-filename"
                      placeholder="Mis. KP_205_2023_ARFF_CGK.pdf"
                      value={originalFileName}
                      onChange={(e) => setOriginalFileName(e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label htmlFor="reg-content" className={labelCls}>
                      Isi / Ekstrak Teks Regulasi <span className="text-[#DC2626]">*</span>
                    </label>
                    <textarea
                      id="reg-content"
                      required
                      rows={5}
                      minLength={10}
                      placeholder="Tempel ekstrak teks resmi (gunakan penanda BAB / Pasal agar pengindeksan dan perbandingan regulasi akurat)..."
                      value={contentText}
                      onChange={(e) => setContentText(e.target.value)}
                      className={inputCls}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Section 8: Ringkasan dan Konfirmasi */}
            <div className="space-y-3 rounded-xl border border-[#E2E8F0] p-2.5">
              {renderSectionHeader('summary')}
              {expanded.summary && (
                <div className="space-y-3 px-1.5 pb-1.5">
                  <div className="grid grid-cols-1 gap-2 rounded-lg border border-[#E2E8F0] bg-[#F5F7FA]/70 p-3 text-[11px] sm:grid-cols-2">
                    <div>
                      <span className="text-[#667085]">Nomor &amp; Versi:</span>{' '}
                      <span className="font-semibold text-[#101828]">
                        {documentNumber || '—'} · v{versionNumber || '1.0'}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#667085]">Kelompok / Subkategori:</span>{' '}
                      <span className="font-semibold text-[#101828]">
                        {documentGroup
                          ? `${documentGroup} · ${getSubCategoryLabel(documentGroup, subCategory)}`
                          : 'Belum ditetapkan'}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#667085]">Kategori Eksisting:</span>{' '}
                      <span className="font-semibold text-[#101828]">
                        {regulatoryCategoryLabel(regulatoryCategory)}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#667085]">Kerahasiaan (Draf):</span>{' '}
                      <span className="font-semibold text-[#101828]">
                        {confidentialityLevel
                          ? CONFIDENTIALITY_LEVEL_OPTIONS.find((o) => o.value === confidentialityLevel)?.shortLabel
                          : 'Belum Diklasifikasikan'}
                        {effectiveRestricted ? ' (Terbatas)' : ''}
                      </span>
                    </div>
                  </div>
                  <label className="flex items-start gap-2 rounded-lg border border-[#CBD5E1] bg-white p-3 text-xs text-[#344054]">
                    <input
                      type="checkbox"
                      checked={confirmed}
                      onChange={(e) => setConfirmed(e.target.checked)}
                      className="mt-0.5"
                    />
                    <span>
                      Saya menyatakan informasi dan ekstrak teks yang didaftarkan telah diperiksa dan
                      disimpan sementara sebagai <span className="font-semibold text-[#0B1F3A]">Draf</span>{' '}
                      sebelum masuk proses tinjauan dan validasi resmi.
                    </span>
                  </label>
                </div>
              )}
            </div>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-2 border-t border-[#E2E8F0] px-6 py-3.5">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[#CBD5E1] bg-white px-4 py-2 text-xs font-medium text-[#344054] transition-colors hover:bg-[#F5F7FA]"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-[var(--color-brand-primary)] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--color-brand-primary-hover)] disabled:opacity-50"
            >
              {saving ? 'Menyimpan...' : 'Simpan Regulasi sebagai Draf'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
