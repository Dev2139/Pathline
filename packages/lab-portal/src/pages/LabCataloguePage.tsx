import React, { useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Clock,
  FlaskConical,
  HelpCircle,
  Home,
  Layers,
  ListChecks,
  Package,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useLabPortal } from '../context/LabPortalContext.js';
import {
  type DiseaseCategoryOption,
  type LabFaqRecord,
  type LabMedicalContentBlock,
  type LabPackageRecord,
  type LabParameterRecord,
  type LabTestRecord,
  type MasterTestOption,
} from '../services/labApi.js';

interface LabCataloguePageProps {
  tests: LabTestRecord[];
  packages: LabPackageRecord[];
  masterTests?: MasterTestOption[];
  diseaseCategories?: DiseaseCategoryOption[];
  loading: boolean;
  onRefresh: () => void;
}

const DEFAULT_SAMPLE_TYPES = [
  'EDTA Whole Blood',
  'Serum',
  'Plasma (Fluoride)',
  'Whole Blood + Serum',
  'Midstream Urine',
  'Stool Sample',
  'Sputum / Swab',
  'Whole Blood + Urine',
];

const DEFAULT_MEDICAL_BLOCKS: LabMedicalContentBlock[] = [
  {
    blockId: 'about',
    sectionKey: 'about',
    heading: 'About This Health Package',
    contentType: 'PARAGRAPH',
    content: '',
    displayOrder: 1,
    visibility: true,
  },
  {
    blockId: 'who_should_take',
    sectionKey: 'who_should_take',
    heading: 'Who Should Take This Package?',
    contentType: 'PARAGRAPH',
    content: '',
    displayOrder: 2,
    visibility: true,
  },
  {
    blockId: 'preparation',
    sectionKey: 'preparation',
    heading: 'Sample Collection & Preparation Guidelines',
    contentType: 'PARAGRAPH',
    content: '',
    displayOrder: 3,
    visibility: true,
  },
];

type TestEditorTab = 'basic' | 'clinical' | 'parameters' | 'faqs';
type PkgEditorTab = 'basic' | 'tests' | 'content' | 'faqs';

export const LabCataloguePage: React.FC<LabCataloguePageProps> = ({
  tests,
  packages,
  masterTests = [],
  diseaseCategories = [],
  loading,
  onRefresh,
}) => {
  const { api } = useLabPortal();
  const [tab, setTab] = useState<'tests' | 'packages'>('tests');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');

  // Test Modal State
  const [showTestModal, setShowTestModal] = useState(false);
  const [editingTest, setEditingTest] = useState<LabTestRecord | null>(null);
  const [testModalTab, setTestModalTab] = useState<TestEditorTab>('basic');
  const [prefillMasterId, setPrefillMasterId] = useState('');
  const [testName, setTestName] = useState('');
  const [testCode, setTestCode] = useState('');
  const [testShortName, setTestShortName] = useState('');
  const [testAliases, setTestAliases] = useState('');
  const [testCategorySlug, setTestCategorySlug] = useState('');
  const [testSampleType, setTestSampleType] = useState('EDTA Whole Blood');
  const [testTurnaroundHours, setTestTurnaroundHours] = useState('24');
  const [testFasting, setTestFasting] = useState(false);
  const [testFastingHours, setTestFastingHours] = useState('10');
  const [testPreparation, setTestPreparation] = useState('');
  const [testPriceRupees, setTestPriceRupees] = useState('');
  const [testMrpRupees, setTestMrpRupees] = useState('');
  const [testHomeCollection, setTestHomeCollection] = useState(true);
  const [testLabVisit, setTestLabVisit] = useState(true);
  const [testIsActive, setTestIsActive] = useState(true);
  const [testShortDesc, setTestShortDesc] = useState('');
  const [testAbout, setTestAbout] = useState('');
  const [testClinicalPurpose, setTestClinicalPurpose] = useState('');
  const [testWhatItMeasures, setTestWhatItMeasures] = useState('');
  const [testGeneralResultInfo, setTestGeneralResultInfo] = useState('');
  const [testLimitations, setTestLimitations] = useState('');
  const [testIndicationsText, setTestIndicationsText] = useState('');
  const [testParameters, setTestParameters] = useState<LabParameterRecord[]>([]);
  const [testFaqs, setTestFaqs] = useState<LabFaqRecord[]>([]);
  const [savingTest, setSavingTest] = useState(false);

  // Package Modal State
  const [showPkgModal, setShowPkgModal] = useState(false);
  const [editingPkg, setEditingPkg] = useState<LabPackageRecord | null>(null);
  const [pkgModalTab, setPkgModalTab] = useState<PkgEditorTab>('basic');
  const [pkgName, setPkgName] = useState('');
  const [pkgShortName, setPkgShortName] = useState('');
  const [pkgAliases, setPkgAliases] = useState('');
  const [pkgCategorySlug, setPkgCategorySlug] = useState('');
  const [pkgRecommendedGroup, setPkgRecommendedGroup] = useState('All Adults (18+ Years)');
  const [pkgTurnaroundHours, setPkgTurnaroundHours] = useState('24');
  const [pkgFasting, setPkgFasting] = useState(true);
  const [pkgFastingHours, setPkgFastingHours] = useState('10');
  const [pkgPreparation, setPkgPreparation] = useState('');
  const [pkgPriceRupees, setPkgPriceRupees] = useState('');
  const [pkgMrpRupees, setPkgMrpRupees] = useState('');
  const [pkgTwoMemberRupees, setPkgTwoMemberRupees] = useState('');
  const [pkgHomeCollection, setPkgHomeCollection] = useState(true);
  const [pkgLabVisit, setPkgLabVisit] = useState(true);
  const [pkgIsActive, setPkgIsActive] = useState(true);
  const [pkgShortDesc, setPkgShortDesc] = useState('');
  const [pkgDescription, setPkgDescription] = useState('');
  const [pkgIncludedTestIds, setPkgIncludedTestIds] = useState<string[]>([]);
  const [pkgManualTestsText, setPkgManualTestsText] = useState('');
  const [pkgTestFilter, setPkgTestFilter] = useState('');
  const [pkgMedicalBlocks, setPkgMedicalBlocks] = useState<LabMedicalContentBlock[]>(
    DEFAULT_MEDICAL_BLOCKS,
  );
  const [pkgFaqs, setPkgFaqs] = useState<LabFaqRecord[]>([]);
  const [savingPkg, setSavingPkg] = useState(false);

  const categoryNameBySlug = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of diseaseCategories) {
      map.set(c.slug, c.name);
    }
    return map;
  }, [diseaseCategories]);

  const combinedTestChoices = useMemo(() => {
    const map = new Map<string, MasterTestOption>();
    for (const mt of masterTests) {
      map.set(mt._id, mt);
    }
    for (const t of tests) {
      if (!map.has(t._id)) {
        map.set(t._id, {
          _id: t._id,
          code: t.code,
          name: t.name,
          slug: t.slug,
          shortName: t.shortName,
          sampleType: t.sampleType,
          parameterCount: t.parameterCount ?? t.parameters?.length ?? 1,
          parameters: t.parameters,
          categorySlug: t.categorySlug,
          pricePaise: t.pricePaise,
          mrpPaise: t.mrpPaise,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [masterTests, tests]);

  const estimatedPkgComposition = useMemo(() => {
    const selectedSet = new Set(pkgIncludedTestIds);
    const paramNames = new Set<string>();
    let fallbackCount = 0;
    for (const choice of combinedTestChoices) {
      if (!selectedSet.has(choice._id)) continue;
      if (choice.parameters && choice.parameters.length > 0) {
        for (const p of choice.parameters) {
          if (p.name?.trim()) paramNames.add(p.name.trim().toLowerCase());
        }
      } else {
        fallbackCount += Math.max(1, choice.parameterCount ?? 1);
      }
    }
    const manualLines = pkgManualTestsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    return {
      selectedTestsCount: pkgIncludedTestIds.length || manualLines.length,
      estimatedParamCount: Math.max(1, paramNames.size + fallbackCount),
    };
  }, [combinedTestChoices, pkgIncludedTestIds, pkgManualTestsText]);

  const filteredTests = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tests.filter((t) => {
      if (categoryFilter !== 'all') {
        const slug = t.categorySlug || t.category || '';
        if (slug !== categoryFilter) return false;
      }
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.code.toLowerCase().includes(q) ||
        (t.shortName ?? '').toLowerCase().includes(q) ||
        (t.categorySlug ?? t.category ?? '').toLowerCase().includes(q)
      );
    });
  }, [tests, search, categoryFilter]);

  const filteredPackages = useMemo(() => {
    const q = search.trim().toLowerCase();
    return packages.filter((p) => {
      if (categoryFilter !== 'all') {
        const slug = p.categorySlug || p.category || '';
        if (slug !== categoryFilter) return false;
      }
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        (p.shortName ?? '').toLowerCase().includes(q) ||
        (p.categorySlug ?? p.category ?? '').toLowerCase().includes(q)
      );
    });
  }, [packages, search, categoryFilter]);

  const applyMasterPrefill = (masterId: string) => {
    setPrefillMasterId(masterId);
    const chosen = masterTests.find((m) => m._id === masterId);
    if (!chosen) return;
    setTestName(chosen.name);
    setTestCode(`${chosen.code}-LAB`);
    setTestShortName(chosen.shortName ?? '');
    setTestCategorySlug(chosen.categorySlug ?? diseaseCategories[0]?.slug ?? '');
    setTestSampleType(chosen.sampleType || 'EDTA Whole Blood');
    setTestPriceRupees(String(Math.round((chosen.pricePaise || 35000) / 100)));
    setTestMrpRupees(chosen.mrpPaise ? String(Math.round(chosen.mrpPaise / 100)) : '');
    setTestParameters(
      (chosen.parameters ?? []).map((p, idx) => ({
        name: p.name,
        unit: p.unit ?? '',
        referenceRange: p.referenceRange ?? p.referenceRangeNote ?? '',
        method: p.method ?? p.methodology ?? '',
        description: p.description ?? '',
        clinicalSignificance: p.clinicalSignificance ?? '',
        displayOrder: idx + 1,
        isActive: true,
      })),
    );
    toast.success(`Prefilled structure & parameters from ${chosen.name}`);
  };

  const openCreateTest = () => {
    setEditingTest(null);
    setTestModalTab('basic');
    setPrefillMasterId('');
    setTestName('');
    setTestCode('');
    setTestShortName('');
    setTestAliases('');
    setTestCategorySlug(diseaseCategories[0]?.slug ?? 'blood-disorders-anemia');
    setTestSampleType('EDTA Whole Blood');
    setTestTurnaroundHours('24');
    setTestFasting(false);
    setTestFastingHours('10');
    setTestPreparation('No special fasting required unless directed by your physician.');
    setTestPriceRupees('');
    setTestMrpRupees('');
    setTestHomeCollection(true);
    setTestLabVisit(true);
    setTestIsActive(true);
    setTestShortDesc('');
    setTestAbout('');
    setTestClinicalPurpose('');
    setTestWhatItMeasures('');
    setTestGeneralResultInfo('');
    setTestLimitations('');
    setTestIndicationsText('');
    setTestParameters([]);
    setTestFaqs([]);
    setShowTestModal(true);
  };

  const openEditTest = (t: LabTestRecord) => {
    setEditingTest(t);
    setTestModalTab('basic');
    setPrefillMasterId('');
    setTestName(t.name);
    setTestCode(t.code);
    setTestShortName(t.shortName ?? '');
    setTestAliases((t.aliases ?? []).join(', '));
    setTestCategorySlug(t.categorySlug ?? diseaseCategories[0]?.slug ?? '');
    setTestSampleType(t.sampleType ?? 'EDTA Whole Blood');
    setTestTurnaroundHours(String(t.reportTurnaroundHours ?? t.turnaroundHours ?? 24));
    setTestFasting(Boolean(t.fastingRequired));
    setTestFastingHours(String(t.fastingHours ?? 10));
    setTestPreparation(t.preparation ?? '');
    setTestPriceRupees(String(Math.round(t.pricePaise / 100)));
    setTestMrpRupees(t.mrpPaise ? String(Math.round(t.mrpPaise / 100)) : '');
    setTestHomeCollection(t.homeCollectionAvailable !== false);
    setTestLabVisit(t.labVisitAvailable !== false);
    setTestIsActive(t.isActive !== false);
    setTestShortDesc(t.shortDescription ?? t.description ?? '');
    setTestAbout(t.aboutTest ?? '');
    setTestClinicalPurpose(t.clinicalPurpose ?? '');
    setTestWhatItMeasures(t.whatItMeasures ?? '');
    setTestGeneralResultInfo(t.generalResultInformation ?? '');
    setTestLimitations(t.limitations ?? '');
    setTestIndicationsText((t.indications ?? []).join('\n'));
    setTestParameters(
      (t.parameters ?? []).map((p, idx) => ({
        name: p.name,
        unit: p.unit ?? '',
        referenceRange: p.referenceRange ?? p.referenceRangeNote ?? '',
        method: p.method ?? p.methodology ?? '',
        description: p.description ?? '',
        clinicalSignificance: p.clinicalSignificance ?? '',
        displayOrder: p.displayOrder ?? idx + 1,
        isActive: p.isActive !== false,
      })),
    );
    setTestFaqs(
      (t.faqs ?? []).map((f, idx) => ({
        question: f.question,
        answer: f.answer,
        displayOrder: f.displayOrder ?? idx + 1,
        isActive: f.isActive !== false,
      })),
    );
    setShowTestModal(true);
  };

  const handleSaveTest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!testName.trim() || !testCode.trim() || !testPriceRupees) {
      toast.error('Please provide test name, code, and price.');
      return;
    }
    const cleanParams = testParameters
      .filter((p) => p.name.trim())
      .map((p, idx) => ({
        name: p.name.trim(),
        unit: p.unit?.trim() || undefined,
        referenceRange: p.referenceRange?.trim() || undefined,
        method: p.method?.trim() || undefined,
        description: p.description?.trim() || undefined,
        clinicalSignificance: p.clinicalSignificance?.trim() || undefined,
        displayOrder: idx + 1,
        isActive: true,
      }));

    const cleanFaqs = testFaqs
      .filter((f) => f.question.trim() && f.answer.trim())
      .map((f, idx) => ({
        question: f.question.trim(),
        answer: f.answer.trim(),
        displayOrder: idx + 1,
        isActive: true,
      }));

    const payload: Record<string, unknown> = {
      name: testName.trim(),
      code: testCode.trim().toUpperCase(),
      shortName: testShortName.trim() || undefined,
      aliases: testAliases
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      categorySlug: testCategorySlug || undefined,
      category: categoryNameBySlug.get(testCategorySlug) ?? (testCategorySlug || 'Pathology'),
      sampleType: testSampleType.trim() || 'Serum',
      fastingRequired: testFasting,
      fastingHours: testFasting ? Math.max(0, Number(testFastingHours) || 10) : 0,
      preparation: testPreparation.trim() || undefined,
      reportTurnaroundHours: Math.max(1, Number(testTurnaroundHours) || 24),
      turnaroundHours: Math.max(1, Number(testTurnaroundHours) || 24),
      pricePaise: Math.max(100, Math.round(Number(testPriceRupees) * 100)),
      mrpPaise: testMrpRupees ? Math.round(Number(testMrpRupees) * 100) : undefined,
      shortDescription: testShortDesc.trim() || undefined,
      description: testShortDesc.trim() || undefined,
      aboutTest: testAbout.trim() || undefined,
      clinicalPurpose: testClinicalPurpose.trim() || undefined,
      whatItMeasures: testWhatItMeasures.trim() || undefined,
      generalResultInformation: testGeneralResultInfo.trim() || undefined,
      limitations: testLimitations.trim() || undefined,
      indications: testIndicationsText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
      homeCollectionAvailable: testHomeCollection,
      labVisitAvailable: testLabVisit,
      isActive: testIsActive,
      parameters: cleanParams,
      faqs: cleanFaqs,
    };

    setSavingTest(true);
    try {
      if (editingTest) {
        await api.updateTest(editingTest._id, payload);
        toast.success('Test updated & synced with Customer Portal');
      } else {
        await api.createTest(payload);
        toast.success('Diagnostic test added & published to catalogue');
      }
      setShowTestModal(false);
      onRefresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to save test');
    } finally {
      setSavingTest(false);
    }
  };

  const handleDeleteTest = async (id: string) => {
    try {
      await api.deleteTest(id);
      toast.success('Test removed from your lab catalogue');
      onRefresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to remove test');
    }
  };

  const handleToggleTestActive = async (t: LabTestRecord) => {
    try {
      await api.updateTest(t._id, { isActive: !(t.isActive !== false) });
      toast.success(t.isActive !== false ? 'Test paused in marketplace' : 'Test activated');
      onRefresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update status');
    }
  };

  const openCreatePkg = () => {
    setEditingPkg(null);
    setPkgModalTab('basic');
    setPkgName('');
    setPkgShortName('');
    setPkgAliases('');
    setPkgCategorySlug(diseaseCategories[0]?.slug ?? 'preventive-health-full-body');
    setPkgRecommendedGroup('All Adults (18+ Years)');
    setPkgTurnaroundHours('24');
    setPkgFasting(true);
    setPkgFastingHours('10');
    setPkgPreparation('Overnight fasting of 10–12 hours (water permitted) recommended before blood draw.');
    setPkgPriceRupees('');
    setPkgMrpRupees('');
    setPkgTwoMemberRupees('');
    setPkgHomeCollection(true);
    setPkgLabVisit(true);
    setPkgIsActive(true);
    setPkgShortDesc('');
    setPkgDescription('');
    setPkgIncludedTestIds([]);
    setPkgManualTestsText('');
    setPkgTestFilter('');
    setPkgMedicalBlocks(DEFAULT_MEDICAL_BLOCKS.map((b) => ({ ...b })));
    setPkgFaqs([]);
    setShowPkgModal(true);
  };

  const openEditPkg = (p: LabPackageRecord) => {
    setEditingPkg(p);
    setPkgModalTab('basic');
    setPkgName(p.name);
    setPkgShortName(p.shortName ?? '');
    setPkgAliases((p.aliases ?? []).join(', '));
    setPkgCategorySlug(p.categorySlug ?? diseaseCategories[0]?.slug ?? '');
    setPkgRecommendedGroup(p.recommendedPatientGroup ?? 'All Adults (18+ Years)');
    setPkgTurnaroundHours(String(p.reportTurnaroundHours ?? p.turnaroundHours ?? 24));
    setPkgFasting(p.fastingRequired !== false);
    setPkgFastingHours(String(p.fastingHours ?? 10));
    setPkgPreparation(p.preparation ?? '');
    setPkgPriceRupees(String(Math.round(p.pricePaise / 100)));
    setPkgMrpRupees(p.mrpPaise ? String(Math.round(p.mrpPaise / 100)) : '');
    setPkgTwoMemberRupees(p.twoMemberPricePaise ? String(Math.round(p.twoMemberPricePaise / 100)) : '');
    setPkgHomeCollection(p.homeCollection !== false);
    setPkgLabVisit(p.labVisitAvailable !== false);
    setPkgIsActive(p.isActive !== false);
    setPkgShortDesc(p.shortDescription ?? '');
    setPkgDescription(p.description ?? '');
    setPkgIncludedTestIds((p.includedTestIds ?? []).map(String));
    setPkgManualTestsText((p.testsIncluded ?? []).join(', '));
    setPkgTestFilter('');
    setPkgMedicalBlocks(
      p.medicalContentBlocks && p.medicalContentBlocks.length > 0
        ? p.medicalContentBlocks.map((b, idx) => ({
            blockId: b.blockId || b.sectionKey || `block-${idx}`,
            sectionKey: b.sectionKey || 'about',
            heading: b.heading,
            contentType: b.contentType || 'PARAGRAPH',
            content: b.content || '',
            items: b.items,
            displayOrder: b.displayOrder ?? idx + 1,
            visibility: b.visibility !== false,
          }))
        : DEFAULT_MEDICAL_BLOCKS.map((b) => ({ ...b })),
    );
    setPkgFaqs(
      (p.faqs ?? []).map((f, idx) => ({
        question: f.question,
        answer: f.answer,
        displayOrder: f.displayOrder ?? idx + 1,
        isActive: f.isActive !== false,
      })),
    );
    setShowPkgModal(true);
  };

  const handleSavePkg = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pkgName.trim() || !pkgPriceRupees) {
      toast.error('Please enter package title and selling price.');
      return;
    }

    const cleanBlocks = pkgMedicalBlocks
      .filter((b) => b.heading.trim() && b.content.trim())
      .map((b, idx) => ({
        blockId: b.blockId || b.sectionKey || `block-${idx + 1}`,
        sectionKey: b.sectionKey || 'about',
        heading: b.heading.trim(),
        contentType: b.contentType || 'PARAGRAPH',
        content: b.content.trim(),
        items: b.items,
        displayOrder: idx + 1,
        visibility: b.visibility !== false,
      }));

    const cleanFaqs = pkgFaqs
      .filter((f) => f.question.trim() && f.answer.trim())
      .map((f, idx) => ({
        question: f.question.trim(),
        answer: f.answer.trim(),
        displayOrder: idx + 1,
        isActive: true,
      }));

    const payload: Record<string, unknown> = {
      name: pkgName.trim(),
      shortName: pkgShortName.trim() || undefined,
      aliases: pkgAliases
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      categorySlug: pkgCategorySlug || undefined,
      category: categoryNameBySlug.get(pkgCategorySlug) ?? (pkgCategorySlug || 'Health Packages'),
      recommendedPatientGroup: pkgRecommendedGroup.trim() || undefined,
      includedTestIds: pkgIncludedTestIds,
      testsIncluded: pkgManualTestsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      parameterCount: estimatedPkgComposition.estimatedParamCount,
      reportTurnaroundHours: Math.max(1, Number(pkgTurnaroundHours) || 24),
      turnaroundHours: Math.max(1, Number(pkgTurnaroundHours) || 24),
      fastingRequired: pkgFasting,
      fastingHours: pkgFasting ? Math.max(0, Number(pkgFastingHours) || 10) : 0,
      preparation: pkgPreparation.trim() || undefined,
      pricePaise: Math.max(100, Math.round(Number(pkgPriceRupees) * 100)),
      mrpPaise: pkgMrpRupees ? Math.round(Number(pkgMrpRupees) * 100) : undefined,
      twoMemberPricePaise: pkgTwoMemberRupees
        ? Math.round(Number(pkgTwoMemberRupees) * 100)
        : undefined,
      homeCollection: pkgHomeCollection,
      labVisitAvailable: pkgLabVisit,
      isActive: pkgIsActive,
      shortDescription: pkgShortDesc.trim() || undefined,
      description: pkgDescription.trim() || pkgShortDesc.trim() || undefined,
      medicalContentBlocks: cleanBlocks,
      faqs: cleanFaqs,
    };

    setSavingPkg(true);
    try {
      if (editingPkg) {
        await api.updatePackage(editingPkg._id, payload);
        toast.success('Health package updated & synced across marketplace');
      } else {
        await api.createPackage(payload);
        toast.success('Health package created & published');
      }
      setShowPkgModal(false);
      onRefresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to save package');
    } finally {
      setSavingPkg(false);
    }
  };

  const moveParameter = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= testParameters.length) return;
    const copy = [...testParameters];
    const current = copy[index]!;
    copy[index] = copy[target]!;
    copy[target] = current;
    setTestParameters(copy);
  };

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#F0D98A] bg-gradient-to-r from-[#FFFBEB] via-[#FFFDF7] to-white p-5">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFC700]/25 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#92400E]">
            <Sparkles className="h-3.5 w-3.5" /> Synchronized Customer Marketplace Catalogue
          </span>
          <h2 className="mt-1.5 text-xl font-bold text-[#101828]">Tests &amp; Health Packages Management</h2>
          <p className="text-xs text-[#667085]">
            Maintain clean medical names, disease categories, dynamic parameters, clinical notes, and customer-ready FAQs.
            Changes sync immediately to Pathline Customer Portal.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={tab === 'tests' ? openCreateTest : openCreatePkg}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#FFC700] px-4 py-2.5 text-xs font-bold text-[#101828] shadow-sm transition hover:bg-[#EAB308]"
          >
            <Plus className="h-4 w-4" />
            {tab === 'tests' ? 'Add Diagnostic Test' : 'Add Health Package'}
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-[#E4E7EC] bg-white p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#667085]">Active Lab Tests</p>
          <p className="mt-1 text-2xl font-extrabold text-[#101828]">
            {tests.filter((t) => t.isActive !== false).length}
            <span className="ml-1.5 text-xs font-medium text-[#667085]">/ {tests.length} total</span>
          </p>
        </div>
        <div className="rounded-xl border border-[#E4E7EC] bg-white p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#667085]">Health Packages</p>
          <p className="mt-1 text-2xl font-extrabold text-[#101828]">{packages.length}</p>
        </div>
        <div className="rounded-xl border border-[#E4E7EC] bg-white p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#667085]">Disease Categories</p>
          <p className="mt-1 text-2xl font-extrabold text-[#101828]">{diseaseCategories.length}</p>
        </div>
        <div className="rounded-xl border border-[#E4E7EC] bg-white p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#667085]">Master Reference Tests</p>
          <p className="mt-1 text-2xl font-extrabold text-[#101828]">{masterTests.length}</p>
        </div>
      </div>

      {/* Tabs + Search + Category Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E4E7EC] bg-white p-4">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setTab('tests')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
              tab === 'tests'
                ? 'bg-[#FFC700] text-[#101828] shadow-sm'
                : 'bg-[#F8FAFC] text-[#667085] hover:bg-[#FFF9E5]'
            }`}
          >
            <FlaskConical className="h-3.5 w-3.5" />
            Diagnostic Tests ({tests.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('packages')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
              tab === 'packages'
                ? 'bg-[#FFC700] text-[#101828] shadow-sm'
                : 'bg-[#F8FAFC] text-[#667085] hover:bg-[#FFF9E5]'
            }`}
          >
            <Package className="h-3.5 w-3.5" />
            Health Packages ({packages.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#667085]" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, code, category..."
              className="w-56 rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] py-2 pl-9 pr-3 text-xs outline-none focus:border-[#FFC700] focus:bg-white"
            />
          </div>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] px-3 py-2 text-xs font-medium text-[#101828] outline-none focus:border-[#FFC700]"
          >
            <option value="all">All Disease Categories ({diseaseCategories.length})</option>
            {diseaseCategories.map((cat) => (
              <option key={cat._id} value={cat.slug}>
                {cat.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Content Grid */}
      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-44 animate-pulse rounded-2xl border border-[#E4E7EC] bg-white" />
          ))}
        </div>
      ) : tab === 'tests' ? (
        filteredTests.length === 0 ? (
          <div className="rounded-2xl border border-[#E4E7EC] bg-white p-12 text-center">
            <FlaskConical className="mx-auto h-8 w-8 text-[#98A2B3]" />
            <p className="mt-2 text-sm font-semibold text-[#101828]">No tests match your filter</p>
            <p className="mt-1 text-xs text-[#667085]">
              Add a test or import metadata from any master Pathline test template.
            </p>
            <button
              type="button"
              onClick={openCreateTest}
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#FFC700] px-4 py-2 text-xs font-bold text-[#101828]"
            >
              <Plus className="h-4 w-4" /> Add Diagnostic Test
            </button>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filteredTests.map((t) => {
              const catLabel =
                categoryNameBySlug.get(t.categorySlug ?? '') ||
                t.category ||
                'Pathology Test';
              const paramCount = t.parameterCount ?? t.parameters?.length ?? 1;
              const tat = t.reportTurnaroundHours ?? t.turnaroundHours ?? 24;
              return (
                <div
                  key={t._id}
                  className="flex flex-col justify-between rounded-2xl border border-[#E4E7EC] bg-white p-5 transition hover:border-[#F0D98A] hover:shadow-sm"
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="rounded-full bg-[#FFF5CC] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#92400E]">
                        {catLabel}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          t.isActive !== false
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {t.isActive !== false ? 'LIVE' : 'PAUSED'}
                      </span>
                    </div>

                    <h3 className="mt-2.5 text-sm font-bold text-[#101828] line-clamp-2">{t.name}</h3>
                    <p className="mt-0.5 text-[11px] font-semibold text-[#667085]">
                      Code: {t.code} • {paramCount} {paramCount === 1 ? 'Parameter' : 'Parameters'}
                    </p>
                    {(t.shortDescription || t.description) && (
                      <p className="mt-2 text-xs text-[#475467] line-clamp-2">
                        {t.shortDescription || t.description}
                      </p>
                    )}

                    <div className="mt-3 flex flex-wrap gap-1.5 text-[11px] text-[#475467]">
                      <span className="inline-flex items-center gap-1 rounded-lg bg-[#F8FAFC] px-2 py-1">
                        <FlaskConical className="h-3 w-3 text-[#A16207]" />
                        {t.sampleType || 'Serum'}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-lg bg-[#F8FAFC] px-2 py-1">
                        <Clock className="h-3 w-3 text-[#A16207]" />
                        {tat} hrs
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-lg bg-[#F8FAFC] px-2 py-1">
                        {t.fastingRequired
                          ? `Fasting ${t.fastingHours || 10}h`
                          : 'No Fasting'}
                      </span>
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-[#F2F4F7] pt-3">
                    <div>
                      <span className="text-lg font-extrabold text-[#101828]">
                        ₹{Math.round(t.pricePaise / 100)}
                      </span>
                      {t.mrpPaise && t.mrpPaise > t.pricePaise && (
                        <span className="ml-1.5 text-xs text-[#98A2B3] line-through">
                          ₹{Math.round(t.mrpPaise / 100)}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEditTest(t)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#E4E7EC] px-2.5 py-1.5 text-[11px] font-bold text-[#101828] hover:bg-[#FFF9E5]"
                      >
                        <Pencil className="h-3 w-3" /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleTestActive(t)}
                        className="rounded-lg border border-[#E4E7EC] px-2.5 py-1.5 text-[11px] font-semibold text-[#475467] hover:bg-[#F8FAFC]"
                      >
                        {t.isActive !== false ? 'Pause' : 'Activate'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteTest(t._id)}
                        aria-label={`Delete ${t.name}`}
                        className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : filteredPackages.length === 0 ? (
        <div className="rounded-2xl border border-[#E4E7EC] bg-white p-12 text-center">
          <Package className="mx-auto h-8 w-8 text-[#98A2B3]" />
          <p className="mt-2 text-sm font-semibold text-[#101828]">No health packages found</p>
          <button
            type="button"
            onClick={openCreatePkg}
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#FFC700] px-4 py-2 text-xs font-bold text-[#101828]"
          >
            <Plus className="h-4 w-4" /> Create Health Package
          </button>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filteredPackages.map((p) => {
            const catLabel =
              categoryNameBySlug.get(p.categorySlug ?? '') ||
              p.category ||
              'Preventive Package';
            const testCount = p.includedTestIds?.length || p.testCount || p.testsIncluded?.length || 0;
            return (
              <div
                key={p._id}
                className="flex flex-col justify-between rounded-2xl border border-[#E4E7EC] bg-white p-5 transition hover:border-[#F0D98A] hover:shadow-sm"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded-full bg-[#FFF5CC] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#92400E]">
                      {catLabel}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span className="rounded-full bg-[#F8FAFC] px-2.5 py-0.5 text-[10px] font-bold text-[#101828]">
                        {testCount} Tests • {p.parameterCount} Parameters
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          p.isActive !== false
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {p.isActive !== false ? 'LIVE' : 'PAUSED'}
                      </span>
                    </div>
                  </div>

                  <h3 className="mt-2.5 text-base font-bold text-[#101828]">{p.name}</h3>
                  {(p.shortDescription || p.description) && (
                    <p className="mt-1 text-xs text-[#475467] line-clamp-2">
                      {p.shortDescription || p.description}
                    </p>
                  )}

                  <div className="mt-3 flex flex-wrap gap-1.5 text-[11px] text-[#475467]">
                    <span className="inline-flex items-center gap-1 rounded-lg bg-[#F8FAFC] px-2 py-1">
                      <Clock className="h-3 w-3 text-[#A16207]" />
                      Report in {p.reportTurnaroundHours ?? p.turnaroundHours ?? 24} hrs
                    </span>
                    {p.homeCollection !== false && (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2 py-1 text-emerald-700">
                        <Home className="h-3 w-3" /> Free Home Collection
                      </span>
                    )}
                    {p.recommendedPatientGroup && (
                      <span className="rounded-lg bg-[#F8FAFC] px-2 py-1">
                        {p.recommendedPatientGroup}
                      </span>
                    )}
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-[#F2F4F7] pt-3">
                  <div>
                    <span className="text-lg font-extrabold text-[#101828]">
                      ₹{Math.round(p.pricePaise / 100)}
                    </span>
                    {p.mrpPaise && p.mrpPaise > p.pricePaise && (
                      <span className="ml-1.5 text-xs text-[#98A2B3] line-through">
                        ₹{Math.round(p.mrpPaise / 100)}
                      </span>
                    )}
                    {p.twoMemberPricePaise && (
                      <span className="ml-2 text-[11px] font-semibold text-[#059669]">
                        2 Members: ₹{Math.round(p.twoMemberPricePaise / 100)}
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => openEditPkg(p)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#E4E7EC] px-3 py-1.5 text-xs font-bold text-[#101828] hover:bg-[#FFF9E5]"
                  >
                    <Pencil className="h-3.5 w-3.5" /> Edit Full Package
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* TEST EDITOR MODAL */}
      {showTestModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E4E7EC] bg-[#FFFDF7] px-6 py-4">
              <div>
                <h3 className="text-base font-bold text-[#101828]">
                  {editingTest ? `Edit Diagnostic Test: ${editingTest.name}` : 'Create Diagnostic Test'}
                </h3>
                <p className="text-xs text-[#667085]">
                  Clinical fields, disease category classification, parameters, and FAQs sync directly to Customer Portal.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowTestModal(false)}
                className="rounded-lg p-1.5 text-[#667085] hover:bg-[#F2F4F7]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Modal Sub-tabs */}
            <div className="flex flex-wrap gap-1 border-b border-[#E4E7EC] bg-[#F8FAFC] px-6 py-2.5">
              {(
                [
                  { id: 'basic', label: '1. Basic & Pricing', icon: FlaskConical },
                  { id: 'clinical', label: '2. Clinical Overview', icon: Layers },
                  {
                    id: 'parameters',
                    label: `3. Parameters (${testParameters.length})`,
                    icon: ListChecks,
                  },
                  { id: 'faqs', label: `4. FAQs (${testFaqs.length})`, icon: HelpCircle },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTestModalTab(item.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                    testModalTab === item.id
                      ? 'bg-[#FFC700] text-[#101828]'
                      : 'text-[#667085] hover:bg-white'
                  }`}
                >
                  <item.icon className="h-3.5 w-3.5" />
                  {item.label}
                </button>
              ))}
            </div>

            <form onSubmit={handleSaveTest} className="flex-1 space-y-4 overflow-y-auto p-6">
              {testModalTab === 'basic' && (
                <>
                  {!editingTest && masterTests.length > 0 && (
                    <div className="rounded-xl border border-[#F0D98A] bg-[#FFFBEB] p-3.5">
                      <label className="block text-xs font-bold text-[#92400E]">
                        Quick Prefill from Master Pathline Test (Optional)
                      </label>
                      <select
                        value={prefillMasterId}
                        onChange={(e) => applyMasterPrefill(e.target.value)}
                        className="mt-1.5 w-full rounded-xl border border-[#E4E7EC] bg-white px-3 py-2 text-xs font-medium outline-none focus:border-[#FFC700]"
                      >
                        <option value="">-- Select a master test to prefill parameters & category --</option>
                        {masterTests.map((m) => (
                          <option key={m._id} value={m._id}>
                            {m.name} ({m.code}) — {m.parameterCount ?? m.parameters?.length ?? 1} params
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="text-xs font-semibold text-[#344054]">Clean Display Test Name *</label>
                      <input
                        value={testName}
                        onChange={(e) => setTestName(e.target.value)}
                        placeholder="e.g., Complete Blood Count (CBC)"
                        className="mt-1 w-full rounded-xl border border-[#D0D5DD] px-3 py-2 text-xs outline-none focus:border-[#FFC700]"
                        required
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-[#344054]">Test Code *</label>
                      <input
                        value={testCode}
                        onChange={(e) => setTestCode(e.target.value)}
                        placeholder="e.g., LAB-CBC-001"
                        className="mt-1 w-full rounded-xl border border-[#D0D5DD] px-3 py-2 text-xs uppercase outline-none focus:border-[#FFC700]"
                        required
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-[#344054]">Short Name</label>
                      <input
                        value={testShortName}
                        onChange={(e) => setTestShortName(e.target.value)}
                        placeholder="e.g., CBC / Hemogram"
                        className="mt-1 w-full rounded-xl border border-[#D0D5DD] px-3 py-2 text-xs outline-none focus:border-[#FFC700]"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-[#344054]">Disease Category *</label>
                      <select
                        value={testCategorySlug}
                        onChange={(e) => setTestCategorySlug(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-[#D0D5DD] bg-white px-3 py-2 text-xs outline-none focus:border-[#FFC700]"
                      >
                        <option value="">Select Category</option>
                        {diseaseCategories.map((cat) => (
                          <option key={cat._id} value={cat.slug}>
                            {cat.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-[#344054]">Sample Type *</label>
                      <input
                        list="lab-sample-types"
                        value={testSampleType}
                        onChange={(e) => setTestSampleType(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-[#D0D5DD] px-3 py-2 text-xs outline-none focus:border-[#FFC700]"
                        required
                      />
                      <datalist id="lab-sample-types">
                        {DEFAULT_SAMPLE_TYPES.map((st) => (
                          <option key={st} value={st} />
                        ))}
                      </datalist>
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-[#344054]">Report Turnaround (Hours)</label>
                      <input
                        type="number"
                        min={1}
                        value={testTurnaroundHours}
                        onChange={(e) => setTestTurnaroundHours(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-[#D0D5DD] px-3 py-2 text-xs outline-none focus:border-[#FFC700]"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-[#344054]">Selling Price (₹) *</label>
                      <input
                        type="number"
                        min={1}
                        value={testPriceRupees}
                        onChange={(e) => setTestPriceRupees(e.target.value)}
                        placeholder="e.g., 350"
                        className="mt-1 w-full rounded-xl border border-[#D0D5DD] px-3 py-2 text-xs outline-none focus:border-[#FFC700]"
                        required
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-[#344054]">MRP (₹ optional)</label>
                      <input
                        type="number"
                        min={0}
                        value={testMrpRupees}
                        onChange={(e) => setTestMrpRupees(e.target.value)}
                        placeholder="e.g., 500"
                        className="mt-1 w-full rounded-xl border border-[#D0D5DD] px-3 py-2 text-xs outline-none focus:border-[#FFC700]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-[#344054]">
                      Search Aliases (comma separated)
                    </label>
                    <input
                      value={testAliases}
                      onChange={(e) => setTestAliases(e.target.value)}
                      placeholder="e.g., Complete Hemogram, CBP, Full Blood Count"
                      className="mt-1 w-full rounded-xl border border-[#D0D5DD] px-3 py-2 text-xs outline-none focus:border-[#FFC700]"
                    />
                  </div>

                  <div className="grid gap-3 rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] p-3.5 sm:grid-cols-2">
                    <label className="flex items-center gap-2 text-xs font-semibold text-[#101828]">
                      <input
                        type="checkbox"
                        checked={testFasting}
                        onChange={(e) => setTestFasting(e.target.checked)}
                      />
                      Fasting Required
                    </label>
                    {testFasting && (
                      <div>
                        <label className="text-[11px] font-semibold text-[#344054]">Fasting Hours</label>
                        <input
                          type="number"
                          min={1}
                          value={testFastingHours}
                          onChange={(e) => setTestFastingHours(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-[#D0D5DD] bg-white px-2.5 py-1.5 text-xs"
                        />
                      </div>
                    )}
                    <label className="flex items-center gap-2 text-xs font-semibold text-[#101828]">
                      <input
                        type="checkbox"
                        checked={testHomeCollection}
                        onChange={(e) => setTestHomeCollection(e.target.checked)}
                      />
                      Home Sample Collection Available
                    </label>
                    <label className="flex items-center gap-2 text-xs font-semibold text-[#101828]">
                      <input
                        type="checkbox"
                        checked={testLabVisit}
                        onChange={(e) => setTestLabVisit(e.target.checked)}
                      />
                      Walk-in Lab Visit Available
                    </label>
                    <label className="flex items-center gap-2 text-xs font-semibold text-[#101828]">
                      <input
                        type="checkbox"
                        checked={testIsActive}
                        onChange={(e) => setTestIsActive(e.target.checked)}
                      />
                      Active in Customer Marketplace
                    </label>
                  </div>
                </>
              )}

              {testModalTab === 'clinical' && (
                <div className="space-y-3">
                  <div>
                    <label className="text-xs font-semibold text-[#344054]">
                      Short Card Summary (1–2 sentences shown on category cards)
                    </label>
                    <textarea
                      rows={2}
                      value={testShortDesc}
                      onChange={(e) => setTestShortDesc(e.target.value)}
                      placeholder="Concise summary of what this test screens or monitors..."
                      className="mt-1 w-full rounded-xl border border-[#D0D5DD] px-3 py-2 text-xs outline-none focus:border-[#FFC700]"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-[#344054]">About the Test</label>
                    <textarea
                      rows={3}
                      value={testAbout}
                      onChange={(e) => setTestAbout(e.target.value)}
                      placeholder="Detailed clinical explanation for patients..."
                      className="mt-1 w-full rounded-xl border border-[#D0D5DD] px-3 py-2 text-xs outline-none focus:border-[#FFC700]"
                    />
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="text-xs font-semibold text-[#344054]">Clinical Purpose</label>
                      <textarea
                        rows={3}
                        value={testClinicalPurpose}
                        onChange={(e) => setTestClinicalPurpose(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-[#D0D5DD] px-3 py-2 text-xs outline-none focus:border-[#FFC700]"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-[#344054]">What It Measures</label>
                      <textarea
                        rows={3}
                        value={testWhatItMeasures}
                        onChange={(e) => setTestWhatItMeasures(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-[#D0D5DD] px-3 py-2 text-xs outline-none focus:border-[#FFC700]"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-[#344054]">Patient Preparation Instructions</label>
                    <textarea
                      rows={2}
                      value={testPreparation}
                      onChange={(e) => setTestPreparation(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#D0D5DD] px-3 py-2 text-xs outline-none focus:border-[#FFC700]"
                    />
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="text-xs font-semibold text-[#344054]">Result Interpretation Note</label>
                      <textarea
                        rows={2}
                        value={testGeneralResultInfo}
                        onChange={(e) => setTestGeneralResultInfo(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-[#D0D5DD] px-3 py-2 text-xs outline-none focus:border-[#FFC700]"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-[#344054]">Indications (one per line)</label>
                      <textarea
                        rows={2}
                        value={testIndicationsText}
                        onChange={(e) => setTestIndicationsText(e.target.value)}
                        placeholder="Persistent fatigue&#10;Pre-surgical evaluation"
                        className="mt-1 w-full rounded-xl border border-[#D0D5DD] px-3 py-2 text-xs outline-none focus:border-[#FFC700]"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-[#344054]">Clinical Limitations (optional)</label>
                    <textarea
                      rows={2}
                      value={testLimitations}
                      onChange={(e) => setTestLimitations(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#D0D5DD] px-3 py-2 text-xs outline-none focus:border-[#FFC700]"
                    />
                  </div>
                </div>
              )}

              {testModalTab === 'parameters' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="text-xs text-[#667085]">
                      Parameter count auto-updates ({Math.max(1, testParameters.length)} parameters).
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        setTestParameters((prev) => [
                          ...prev,
                          { name: '', unit: '', referenceRange: '', method: '', description: '' },
                        ])
                      }
                      className="inline-flex items-center gap-1 rounded-xl bg-[#FFF5CC] px-3 py-1.5 text-xs font-bold text-[#92400E] hover:bg-[#FFC700]"
                    >
                      <Plus className="h-3.5 w-3.5" /> Add Parameter
                    </button>
                  </div>

                  {testParameters.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-[#D0D5DD] p-8 text-center text-xs text-[#667085]">
                      No parameters added yet. Single-marker tests automatically count as 1 parameter, or add detailed markers here.
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {testParameters.map((param, idx) => (
                        <div
                          key={idx}
                          className="rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] p-3"
                        >
                          <div className="mb-2 flex items-center justify-between">
                            <span className="text-[11px] font-bold text-[#344054]">
                              Parameter #{idx + 1}
                            </span>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => moveParameter(idx, -1)}
                                disabled={idx === 0}
                                className="rounded p-1 text-[#667085] hover:bg-white disabled:opacity-30"
                              >
                                <ArrowUp className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => moveParameter(idx, 1)}
                                disabled={idx === testParameters.length - 1}
                                className="rounded p-1 text-[#667085] hover:bg-white disabled:opacity-30"
                              >
                                <ArrowDown className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setTestParameters((prev) => prev.filter((_, i) => i !== idx))
                                }
                                className="rounded p-1 text-red-600 hover:bg-red-50"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>

                          <div className="grid gap-2 sm:grid-cols-3">
                            <input
                              value={param.name}
                              onChange={(e) => {
                                const next = [...testParameters];
                                next[idx] = { ...next[idx]!, name: e.target.value };
                                setTestParameters(next);
                              }}
                              placeholder="Parameter Name (e.g., Hemoglobin)"
                              className="rounded-lg border border-[#D0D5DD] bg-white px-2.5 py-1.5 text-xs outline-none focus:border-[#FFC700]"
                            />
                            <input
                              value={param.unit ?? ''}
                              onChange={(e) => {
                                const next = [...testParameters];
                                next[idx] = { ...next[idx]!, unit: e.target.value };
                                setTestParameters(next);
                              }}
                              placeholder="Unit (e.g., g/dL)"
                              className="rounded-lg border border-[#D0D5DD] bg-white px-2.5 py-1.5 text-xs outline-none focus:border-[#FFC700]"
                            />
                            <input
                              value={param.referenceRange ?? ''}
                              onChange={(e) => {
                                const next = [...testParameters];
                                next[idx] = { ...next[idx]!, referenceRange: e.target.value };
                                setTestParameters(next);
                              }}
                              placeholder="Reference Range (e.g., 12.0 - 16.0)"
                              className="rounded-lg border border-[#D0D5DD] bg-white px-2.5 py-1.5 text-xs outline-none focus:border-[#FFC700]"
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {testModalTab === 'faqs' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="text-xs text-[#667085]">
                      Patient FAQs displayed directly on the customer test detail page.
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        setTestFaqs((prev) => [...prev, { question: '', answer: '' }])
                      }
                      className="inline-flex items-center gap-1 rounded-xl bg-[#FFF5CC] px-3 py-1.5 text-xs font-bold text-[#92400E] hover:bg-[#FFC700]"
                    >
                      <Plus className="h-3.5 w-3.5" /> Add FAQ
                    </button>
                  </div>

                  {testFaqs.map((faq, idx) => (
                    <div key={idx} className="space-y-2 rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] p-3">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold text-[#344054]">FAQ #{idx + 1}</span>
                        <button
                          type="button"
                          onClick={() => setTestFaqs((prev) => prev.filter((_, i) => i !== idx))}
                          className="rounded p-1 text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <input
                        value={faq.question}
                        onChange={(e) => {
                          const next = [...testFaqs];
                          next[idx] = { ...next[idx]!, question: e.target.value };
                          setTestFaqs(next);
                        }}
                        placeholder="Question..."
                        className="w-full rounded-lg border border-[#D0D5DD] bg-white px-2.5 py-1.5 text-xs"
                      />
                      <textarea
                        rows={2}
                        value={faq.answer}
                        onChange={(e) => {
                          const next = [...testFaqs];
                          next[idx] = { ...next[idx]!, answer: e.target.value };
                          setTestFaqs(next);
                        }}
                        placeholder="Answer..."
                        className="w-full rounded-lg border border-[#D0D5DD] bg-white px-2.5 py-1.5 text-xs"
                      />
                    </div>
                  ))}
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 border-t border-[#E4E7EC] pt-4">
                <button
                  type="button"
                  onClick={() => setShowTestModal(false)}
                  className="rounded-xl border border-[#D0D5DD] px-4 py-2 text-xs font-bold text-[#344054]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingTest}
                  className="rounded-xl bg-[#FFC700] px-5 py-2 text-xs font-bold text-[#101828] shadow-sm hover:bg-[#EAB308] disabled:opacity-60"
                >
                  {savingTest ? 'Saving...' : editingTest ? 'Save & Sync Test' : 'Publish Test'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* PACKAGE EDITOR MODAL */}
      {showPkgModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E4E7EC] bg-[#FFFDF7] px-6 py-4">
              <div>
                <h3 className="text-base font-bold text-[#101828]">
                  {editingPkg ? `Edit Health Package: ${editingPkg.name}` : 'Create Health Checkup Package'}
                </h3>
                <p className="text-xs text-[#667085]">
                  Link included diagnostic tests for automatic parameter counts, patient guides, and FAQs.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowPkgModal(false)}
                className="rounded-lg p-1.5 text-[#667085] hover:bg-[#F2F4F7]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex flex-wrap gap-1 border-b border-[#E4E7EC] bg-[#F8FAFC] px-6 py-2.5">
              {(
                [
                  { id: 'basic', label: '1. Package & Pricing', icon: Package },
                  {
                    id: 'tests',
                    label: `2. Included Tests (${estimatedPkgComposition.selectedTestsCount})`,
                    icon: ListChecks,
                  },
                  {
                    id: 'content',
                    label: `3. Medical Blocks (${pkgMedicalBlocks.length})`,
                    icon: Layers,
                  },
                  { id: 'faqs', label: `4. FAQs (${pkgFaqs.length})`, icon: HelpCircle },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setPkgModalTab(item.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                    pkgModalTab === item.id
                      ? 'bg-[#FFC700] text-[#101828]'
                      : 'text-[#667085] hover:bg-white'
                  }`}
                >
                  <item.icon className="h-3.5 w-3.5" />
                  {item.label}
                </button>
              ))}
            </div>

            <form onSubmit={handleSavePkg} className="flex-1 space-y-4 overflow-y-auto p-6">
              {pkgModalTab === 'basic' && (
                <>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="text-xs font-semibold text-[#344054]">Package Name *</label>
                      <input
                        value={pkgName}
                        onChange={(e) => setPkgName(e.target.value)}
                        placeholder="e.g., Comprehensive Executive Wellness Panel"
                        className="mt-1 w-full rounded-xl border border-[#D0D5DD] px-3 py-2 text-xs outline-none focus:border-[#FFC700]"
                        required
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-[#344054]">Short Name</label>
                      <input
                        value={pkgShortName}
                        onChange={(e) => setPkgShortName(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-[#D0D5DD] px-3 py-2 text-xs outline-none focus:border-[#FFC700]"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-[#344054]">Disease / Wellness Category</label>
                      <select
                        value={pkgCategorySlug}
                        onChange={(e) => setPkgCategorySlug(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-[#D0D5DD] bg-white px-3 py-2 text-xs outline-none focus:border-[#FFC700]"
                      >
                        <option value="">Select Category</option>
                        {diseaseCategories.map((cat) => (
                          <option key={cat._id} value={cat.slug}>
                            {cat.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-[#344054]">Recommended Patient Group</label>
                      <input
                        value={pkgRecommendedGroup}
                        onChange={(e) => setPkgRecommendedGroup(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-[#D0D5DD] px-3 py-2 text-xs outline-none focus:border-[#FFC700]"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-[#344054]">Single Member Price (₹) *</label>
                      <input
                        type="number"
                        min={1}
                        value={pkgPriceRupees}
                        onChange={(e) => setPkgPriceRupees(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-[#D0D5DD] px-3 py-2 text-xs outline-none focus:border-[#FFC700]"
                        required
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-[#344054]">MRP (₹ optional)</label>
                      <input
                        type="number"
                        min={0}
                        value={pkgMrpRupees}
                        onChange={(e) => setPkgMrpRupees(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-[#D0D5DD] px-3 py-2 text-xs outline-none focus:border-[#FFC700]"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-[#344054]">2-Member Bundle Price (₹)</label>
                      <input
                        type="number"
                        min={0}
                        value={pkgTwoMemberRupees}
                        onChange={(e) => setPkgTwoMemberRupees(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-[#D0D5DD] px-3 py-2 text-xs outline-none focus:border-[#FFC700]"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-[#344054]">Report Turnaround (Hours)</label>
                      <input
                        type="number"
                        min={1}
                        value={pkgTurnaroundHours}
                        onChange={(e) => setPkgTurnaroundHours(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-[#D0D5DD] px-3 py-2 text-xs outline-none focus:border-[#FFC700]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-[#344054]">Short Summary</label>
                    <input
                      value={pkgShortDesc}
                      onChange={(e) => setPkgShortDesc(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#D0D5DD] px-3 py-2 text-xs outline-none focus:border-[#FFC700]"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-[#344054]">Package Overview Description</label>
                    <textarea
                      rows={3}
                      value={pkgDescription}
                      onChange={(e) => setPkgDescription(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#D0D5DD] px-3 py-2 text-xs outline-none focus:border-[#FFC700]"
                    />
                  </div>

                  <div className="grid gap-3 rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] p-3.5 sm:grid-cols-2">
                    <label className="flex items-center gap-2 text-xs font-semibold text-[#101828]">
                      <input
                        type="checkbox"
                        checked={pkgFasting}
                        onChange={(e) => setPkgFasting(e.target.checked)}
                      />
                      Fasting Required
                    </label>
                    {pkgFasting && (
                      <div>
                        <label className="text-[11px] font-semibold text-[#344054]">Fasting Hours</label>
                        <input
                          type="number"
                          min={1}
                          value={pkgFastingHours}
                          onChange={(e) => setPkgFastingHours(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-[#D0D5DD] bg-white px-2.5 py-1.5 text-xs"
                        />
                      </div>
                    )}
                    <label className="flex items-center gap-2 text-xs font-semibold text-[#101828]">
                      <input
                        type="checkbox"
                        checked={pkgHomeCollection}
                        onChange={(e) => setPkgHomeCollection(e.target.checked)}
                      />
                      Free Home Collection Included
                    </label>
                    <label className="flex items-center gap-2 text-xs font-semibold text-[#101828]">
                      <input
                        type="checkbox"
                        checked={pkgLabVisit}
                        onChange={(e) => setPkgLabVisit(e.target.checked)}
                      />
                      Lab Visit Available
                    </label>
                    <label className="flex items-center gap-2 text-xs font-semibold text-[#101828]">
                      <input
                        type="checkbox"
                        checked={pkgIsActive}
                        onChange={(e) => setPkgIsActive(e.target.checked)}
                      />
                      Active in Customer Marketplace
                    </label>
                  </div>
                </>
              )}

              {pkgModalTab === 'tests' && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#F0D98A] bg-[#FFFBEB] p-3">
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#92400E]">
                      <CheckCircle2 className="h-4 w-4" />
                      Selected: {pkgIncludedTestIds.length} linked tests (~{estimatedPkgComposition.estimatedParamCount}{' '}
                      unique parameters)
                    </div>
                    <input
                      value={pkgTestFilter}
                      onChange={(e) => setPkgTestFilter(e.target.value)}
                      placeholder="Filter tests..."
                      className="rounded-lg border border-[#D0D5DD] bg-white px-3 py-1.5 text-xs outline-none focus:border-[#FFC700]"
                    />
                  </div>

                  <div className="grid max-h-72 gap-2 overflow-y-auto rounded-xl border border-[#E4E7EC] p-3 sm:grid-cols-2">
                    {combinedTestChoices
                      .filter(
                        (c) =>
                          !pkgTestFilter.trim() ||
                          c.name.toLowerCase().includes(pkgTestFilter.toLowerCase()) ||
                          c.code.toLowerCase().includes(pkgTestFilter.toLowerCase()),
                      )
                      .map((choice) => {
                        const checked = pkgIncludedTestIds.includes(choice._id);
                        return (
                          <label
                            key={choice._id}
                            className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-2.5 text-xs transition ${
                              checked
                                ? 'border-[#FFC700] bg-[#FFFBEB]'
                                : 'border-[#E4E7EC] hover:bg-[#F8FAFC]'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setPkgIncludedTestIds((prev) => [...prev, choice._id]);
                                } else {
                                  setPkgIncludedTestIds((prev) =>
                                    prev.filter((id) => id !== choice._id),
                                  );
                                }
                              }}
                              className="mt-0.5"
                            />
                            <div>
                              <p className="font-bold text-[#101828]">{choice.name}</p>
                              <p className="text-[11px] text-[#667085]">
                                {choice.code} • {choice.parameterCount ?? choice.parameters?.length ?? 1}{' '}
                                params • ₹{Math.round(choice.pricePaise / 100)}
                              </p>
                            </div>
                          </label>
                        );
                      })}
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-[#344054]">
                      Additional Included Test Labels (comma-separated, optional fallback)
                    </label>
                    <input
                      value={pkgManualTestsText}
                      onChange={(e) => setPkgManualTestsText(e.target.value)}
                      placeholder="Auto-filled from linked tests above, or add custom test names"
                      className="mt-1 w-full rounded-xl border border-[#D0D5DD] px-3 py-2 text-xs outline-none focus:border-[#FFC700]"
                    />
                  </div>
                </div>
              )}

              {pkgModalTab === 'content' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="text-xs text-[#667085]">
                      Structured medical sections shown on the Package Details accordion/overview.
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        setPkgMedicalBlocks((prev) => [
                          ...prev,
                          {
                            blockId: `custom_${Date.now()}`,
                            sectionKey: 'overview',
                            heading: '',
                            contentType: 'PARAGRAPH',
                            content: '',
                            visibility: true,
                          },
                        ])
                      }
                      className="inline-flex items-center gap-1 rounded-xl bg-[#FFF5CC] px-3 py-1.5 text-xs font-bold text-[#92400E]"
                    >
                      <Plus className="h-3.5 w-3.5" /> Add Section
                    </button>
                  </div>

                  {pkgMedicalBlocks.map((block, idx) => (
                    <div key={idx} className="space-y-2 rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] p-3">
                      <div className="flex items-center justify-between gap-2">
                        <input
                          value={block.heading}
                          onChange={(e) => {
                            const next = [...pkgMedicalBlocks];
                            next[idx] = { ...next[idx]!, heading: e.target.value };
                            setPkgMedicalBlocks(next);
                          }}
                          placeholder="Section Heading"
                          className="flex-1 rounded-lg border border-[#D0D5DD] bg-white px-2.5 py-1.5 text-xs font-semibold"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setPkgMedicalBlocks((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="rounded p-1 text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <textarea
                        rows={3}
                        value={block.content}
                        onChange={(e) => {
                          const next = [...pkgMedicalBlocks];
                          next[idx] = { ...next[idx]!, content: e.target.value };
                          setPkgMedicalBlocks(next);
                        }}
                        placeholder="Section content..."
                        className="w-full rounded-lg border border-[#D0D5DD] bg-white px-2.5 py-1.5 text-xs"
                      />
                    </div>
                  ))}
                </div>
              )}

              {pkgModalTab === 'faqs' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="text-xs text-[#667085]">
                      Package-specific FAQs shown on the Customer Portal package detail page.
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        setPkgFaqs((prev) => [...prev, { question: '', answer: '' }])
                      }
                      className="inline-flex items-center gap-1 rounded-xl bg-[#FFF5CC] px-3 py-1.5 text-xs font-bold text-[#92400E]"
                    >
                      <Plus className="h-3.5 w-3.5" /> Add FAQ
                    </button>
                  </div>

                  {pkgFaqs.map((faq, idx) => (
                    <div key={idx} className="space-y-2 rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] p-3">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold text-[#344054]">FAQ #{idx + 1}</span>
                        <button
                          type="button"
                          onClick={() => setPkgFaqs((prev) => prev.filter((_, i) => i !== idx))}
                          className="rounded p-1 text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <input
                        value={faq.question}
                        onChange={(e) => {
                          const next = [...pkgFaqs];
                          next[idx] = { ...next[idx]!, question: e.target.value };
                          setPkgFaqs(next);
                        }}
                        placeholder="Question..."
                        className="w-full rounded-lg border border-[#D0D5DD] bg-white px-2.5 py-1.5 text-xs"
                      />
                      <textarea
                        rows={2}
                        value={faq.answer}
                        onChange={(e) => {
                          const next = [...pkgFaqs];
                          next[idx] = { ...next[idx]!, answer: e.target.value };
                          setPkgFaqs(next);
                        }}
                        placeholder="Answer..."
                        className="w-full rounded-lg border border-[#D0D5DD] bg-white px-2.5 py-1.5 text-xs"
                      />
                    </div>
                  ))}
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 border-t border-[#E4E7EC] pt-4">
                <button
                  type="button"
                  onClick={() => setShowPkgModal(false)}
                  className="rounded-xl border border-[#D0D5DD] px-4 py-2 text-xs font-bold text-[#344054]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingPkg}
                  className="rounded-xl bg-[#FFC700] px-5 py-2 text-xs font-bold text-[#101828] shadow-sm hover:bg-[#EAB308] disabled:opacity-60"
                >
                  {savingPkg ? 'Saving...' : editingPkg ? 'Save & Sync Package' : 'Publish Package'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
