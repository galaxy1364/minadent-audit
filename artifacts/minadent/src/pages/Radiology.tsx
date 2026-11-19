// Radiology.tsx - Persian RTL Dental Clinic Radiology Management
import { useState, useEffect, useCallback, useMemo } from 'react'
import { usePullToRefresh } from '../lib/usePullToRefresh'
import { useViewMode } from '../hooks/useViewMode'
import { useNavigate } from 'react-router-dom'
import { GlyphRadiology } from '../components/ModuleGlyphs'
import {
  Image,
  Search,
  Eye,
  Smile,
  Camera,
  Calendar,
  User,
  FileText,
  Download,
  ZoomIn,
  Plus,
  Edit2,
  Archive,
  MessageSquare,
  CheckSquare,
  Square,
  Tags,
  LayoutGrid,
  List,
  Phone,
  ShieldCheck,
} from 'lucide-react'
import { PieChart, Pie, Cell, Tooltip as RTooltip, ResponsiveContainer } from 'recharts'
import { fetchRadiologyImages, fetchPatients, createRadiologyImage, updateRadiologyImage } from '../lib/api'
import {
  toJalaliDisplay,
  toJalaliString,
  toJalaliStringPretty,
  formatNumber,
  toPersianDigits,
} from '../lib/persianDate'
import { createPatientRadiologyZip, downloadBlob } from '../lib/zipArchive'
import { RadiologyImage, RadiologyImageInput, Patient } from '../types'
import {
  Card,
  Button,
  Badge,
  Spinner,
  EmptyState,
  Modal,
  Wizard,
  Input,
  Select,
  Textarea,
  showToast,
} from '../components/ui'
import { PersianDateInput } from '../components/PersianDateInput'
import { PatientSelect } from '../components/PatientSelect'
import { PatientAlerts } from '../components/PatientAlerts'
import { recordAuditLog } from '../lib/auditLogger'
import { ToothArchSelect } from '../components/ToothArchSelect'
import { ModuleHeader, ModuleStatCard, ReorderableStatGrid } from '../components/ModuleHeader'
import { useConfirmAction } from '../components/ConfirmAction'
import { DentalRadiologyViewer } from '../components/DentalRadiologyViewer'
import { toothLabel } from '../lib/toothLabel'
import { chimes } from '../lib/chimes'
import { h } from '../lib/haptics'

// ============================================================================
// Constants
// ============================================================================

const imageTypes: { value: string; label: string; color: string }[] = [
  { value: 'panoramic', label: 'پانورامیک', color: 'primary' },
  { value: 'periapical', label: 'پری‌اپیکال', color: 'accent' },
  { value: 'cephalometric', label: 'سفالومتریک', color: 'warning' },
  { value: 'intraoral', label: 'اینتراورال', color: 'success' },
  { value: 'bitewing', label: 'بایت‌وینگ', color: 'secondary' },
  { value: 'cbct', label: 'CBCT', color: 'error' },
  { value: 'other', label: 'سایر', color: 'slate' },
]

const CHART_COLORS = ['#0ea5e9', '#8b5cf6', '#f59e0b', '#10b981', '#ef4444', '#6366f1', '#94a3b8']

function getTypeMeta(type: string | null) {
  return imageTypes.find((t) => t.value === type) || imageTypes[imageTypes.length - 1]
}

// ============================================================================
// Main Component
// ============================================================================

export default function Radiology() {
  const navigate = useNavigate()
  const { confirmAction, ConfirmActionModal } = useConfirmAction()

  const [images, setImages] = useState<RadiologyImage[]>([])
  const [patients, setPatients] = useState<Patient[]>([])
  const [loading, setLoading] = useState(true)

  // Dual View Modes ('grid' vs 'table') standardized with Patients.tsx, Laboratory.tsx & Billing.tsx
  const [viewMode, setViewMode] = useViewMode<'grid' | 'table'>('minadent-radiology-view', 'grid')

  const handleViewModeChange = (mode: 'grid' | 'table') => {
    h.tap()
    setViewMode(mode)
  }

  // Quick filter status/type pills rail
  const [quickFilter, setQuickFilter] = useState<
    'all' | 'panoramic' | 'periapical' | 'cbct' | 'bitewing' | 'cephalometric' | 'other'
  >('all')

  // Filters
  const [searchQuery, setSearchQuery] = useState('')
  const [showMobileSearch, setShowMobileSearch] = useState(false)
  const [filterType, setFilterType] = useState('')

  // Batch Selection & ZIP export
  const [selectedRadIds, setSelectedRadIds] = useState<Set<string>>(new Set())
  const [batchTagModalOpen, setBatchTagModalOpen] = useState(false)
  const [batchToothInput, setBatchToothInput] = useState('')
  const [batchTypeInput, setBatchTypeInput] = useState('')
  const [zippingArchive, setZippingArchive] = useState(false)
  const [zipProgressText, setZipProgressText] = useState('')
  const [savingBatchRad, setSavingBatchRad] = useState(false)

  // Detail modal
  const [selectedImage, setSelectedImage] = useState<RadiologyImage | null>(null)

  useEffect(() => {
    if (!selectedImage) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedImage(null)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [selectedImage])

  // Upload modal
  const [uploadModalOpen, setUploadModalOpen] = useState(false)
  const [uploadWizardStep, setUploadWizardStep] = useState(0)
  const [uploadForm, setUploadForm] = useState({
    patient_id: '',
    image_type: 'panoramic',
    tooth_number: '',
    image_url: '',
    description: '',
    taken_at: '',
    notes: '',
  })
  const [savingImage, setSavingImage] = useState(false)
  // Real gap found: this page could only ever create a new image record
  // — a typo'd tooth number or wrong date had no fix except archiving
  // and re-uploading from scratch. Editing an existing record uses the
  // same modal/wizard, just pre-filled and routed to updateRadiologyImage.
  const [editingImage, setEditingImage] = useState<RadiologyImage | null>(null)

  const openUploadModal = () => {
    setEditingImage(null)
    setUploadForm({
      patient_id: '',
      image_type: 'panoramic',
      tooth_number: '',
      image_url: '',
      description: '',
      taken_at: new Date().toISOString().split('T')[0],
      notes: '',
    })
    setUploadWizardStep(0)
    setUploadModalOpen(true)
  }

  const handleToggleRadSelect = (imgId: string) => {
    h.tap()
    setSelectedRadIds((prev) => {
      const next = new Set(prev)
      if (next.has(imgId)) next.delete(imgId)
      else next.add(imgId)
      return next
    })
  }

  const handleSelectAllRad = () => {
    h.tap()
    if (selectedRadIds.size === filteredImages.length) {
      setSelectedRadIds(new Set())
    } else {
      setSelectedRadIds(new Set(filteredImages.map((i) => i.id)))
    }
  }

  const handleDownloadZip = async (onlySelected = false) => {
    const targetImages = onlySelected ? images.filter((img) => selectedRadIds.has(img.id)) : filteredImages
    if (targetImages.length === 0) {
      showToast('error', 'هیچ تصویری برای خروجی یافت نشد')
      return
    }
    h.tap()
    chimes.playPop()
    setZippingArchive(true)
    setZipProgressText('در حال آماده‌سازی بسته ZIP تصاویر رادیولوژی...')
    try {
      const patientId = targetImages[0]?.patient_id
      const samePatient = targetImages.every((img) => img.patient_id === patientId)
      const patientObj = samePatient && patientId ? patients.find((p) => p.id === patientId) : null

      const fallbackPatient: Patient =
        patientObj ||
        ({
          id: 'clinic-export',
          clinic_id: 'cl-1',
          first_name: 'آرشیو کلینیک',
          last_name: 'دندانپزشکی',
          file_number: 'ALL',
          is_active: true,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        } as Patient)

      const blob = await createPatientRadiologyZip({
        patient: fallbackPatient,
        images: targetImages,
        includeDicomJson: true,
        includeHtmlPortfolio: true,
        onProgress: (_curr, _tot, msg) => setZipProgressText(msg),
      })
      const filename = `Radiology_Archive_${fallbackPatient.file_number || 'Export'}_${toJalaliString(new Date().toISOString()).replace(/\//g, '-')}.zip`
      downloadBlob(blob, filename)
      chimes.playSuccess()
      showToast('success', `آرشیو ZIP با موفقیت دانلود شد (${toPersianDigits(targetImages.length)} تصویر)`)
    } catch (err) {
      console.error('Error generating radiology zip:', err)
      showToast('error', 'خطا در تولید فایل ZIP')
    } finally {
      setZippingArchive(false)
      setZipProgressText('')
    }
  }

  const handleApplyBatchTag = async () => {
    if (selectedRadIds.size === 0) return
    if (!batchToothInput.trim() && !batchTypeInput.trim()) {
      showToast('error', 'حداقل یکی از موارد شماره دندان یا نوع تصویر را وارد فرمایید')
      return
    }
    setSavingBatchRad(true)
    try {
      const promises: Promise<RadiologyImage>[] = []
      for (const radId of Array.from(selectedRadIds)) {
        const patch: Partial<RadiologyImageInput> = {}
        if (batchToothInput.trim()) patch.tooth_number = batchToothInput.trim()
        if (batchTypeInput.trim()) patch.image_type = batchTypeInput.trim()
        promises.push(updateRadiologyImage(radId, patch))
      }
      await Promise.all(promises)
      chimes.playSuccess()
      showToast('success', `برچسب‌های ${toPersianDigits(selectedRadIds.size)} تصویر با موفقیت به‌روزرسانی شد`)
      setBatchTagModalOpen(false)
      setSelectedRadIds(new Set())
      await loadData()
    } catch (err) {
      console.error('Error updating batch radiology:', err)
      showToast('error', 'خطا در به‌روزرسانی دسته‌ای تصاویر')
    } finally {
      setSavingBatchRad(false)
    }
  }

  const openEditImageModal = (img: RadiologyImage) => {
    setSelectedImage(null)
    setEditingImage(img)
    setUploadForm({
      patient_id: img.patient_id,
      image_type: img.image_type || 'panoramic',
      tooth_number: img.tooth_number || '',
      image_url: img.image_url || '',
      description: img.description || '',
      taken_at: img.taken_at || '',
      notes: img.notes || '',
    })
    setUploadWizardStep(0)
    setUploadModalOpen(true)
  }

  const handleSaveImage = () => {
    if (!uploadForm.patient_id) {
      chimes.playWarning()
      showToast('error', 'انتخاب بیمار الزامی است')
      return
    }
    const patientObj = patients.find((p) => p.id === uploadForm.patient_id)
    confirmAction({
      type: editingImage ? 'edit' : 'create',
      title: editingImage ? 'ویرایش تصویر رادیولوژی' : 'ثبت تصویر رادیولوژی',
      fields: [
        {
          label: 'بیمار',
          value: patientObj ? `${patientObj.first_name} ${patientObj.last_name}` : '-',
          highlight: true,
        },
        {
          label: 'نوع تصویر',
          value: imageTypes.find((t) => t.value === uploadForm.image_type)?.label || uploadForm.image_type,
        },
        { label: 'شماره دندان', value: uploadForm.tooth_number ? toothLabel(uploadForm.tooth_number) : '-' },
        { label: 'تاریخ تصویربرداری', value: uploadForm.taken_at ? toJalaliDisplay(uploadForm.taken_at) : '-' },
      ],
      confirmLabel: editingImage ? 'ذخیره تغییرات' : 'ثبت تصویر',
      onConfirm: async () => {
        setSavingImage(true)
        try {
          if (editingImage) {
            await updateRadiologyImage(editingImage.id, {
              patient_id: uploadForm.patient_id,
              image_type: uploadForm.image_type,
              tooth_number: uploadForm.tooth_number || null,
              image_url: uploadForm.image_url || null,
              description: uploadForm.description || null,
              taken_at: uploadForm.taken_at || null,
              notes: uploadForm.notes || null,
            })
            await recordAuditLog({
              table_name: 'radiology_images',
              operation: 'update',
              record_id: editingImage.id,
              summary: `ویرایش تصویر رادیولوژی`,
            })
            chimes.playSuccess()
            showToast('success', 'تصویر ویرایش شد')
            setUploadModalOpen(false)
            await loadData()
            setSavingImage(false)
            return
          }
          const newImage = await createRadiologyImage({
            patient_id: uploadForm.patient_id,
            doctor_id: null,
            encounter_id: null,
            image_type: uploadForm.image_type,
            tooth_number: uploadForm.tooth_number || null,
            image_url: uploadForm.image_url || null,
            description: uploadForm.description || null,
            taken_at: uploadForm.taken_at || null,
            notes: uploadForm.notes || null,
          })
          await recordAuditLog({
            table_name: 'radiology_images',
            operation: 'insert',
            record_id: newImage.id,
            summary: `ایجاد تصویر رادیولوژی: ${uploadForm.image_type}`,
          })
          chimes.playSuccess()
          showToast('success', 'تصویر رادیولوژی ثبت شد')
          setUploadModalOpen(false)
          loadData()
        } catch {
          chimes.playWarning()
          showToast('error', 'خطا در ثبت تصویر')
        } finally {
          setSavingImage(false)
        }
      },
    })
  }

  const handleDeleteImage = (img: RadiologyImage) => {
    setSelectedImage(null)
    // Per clinic policy — and legal record-retention requirements for
    // medical imaging — a radiology image is never permanently deleted,
    // only archived (restorable, hidden from the active gallery).
    confirmAction({
      type: 'status',
      title: 'آرشیو تصویر رادیولوژی',
      warning: 'این تصویر هیچ‌وقت پاک نمی‌شود — فقط از گالری فعال مخفی می‌شود و همیشه قابل بازگردانی است.',
      fields: [{ label: 'بیمار', value: patientName(img), highlight: true }],
      confirmLabel: 'تایید آرشیو',
      onConfirm: async () => {
        try {
          await updateRadiologyImage(img.id, { is_active: false })
          await recordAuditLog({
            table_name: 'radiology_images',
            operation: 'update',
            record_id: img.id,
            summary: `آرشیو تصویر رادیولوژی`,
          })
          chimes.playPop()
          showToast('success', 'تصویر آرشیو شد')
          loadData()
        } catch {
          chimes.playWarning()
          showToast('error', 'خطا در آرشیو کردن')
        }
      },
    })
  }

  // ===========================================================================
  // Data Fetching
  // ===========================================================================

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      const [imgs, pats] = await Promise.all([fetchRadiologyImages(), fetchPatients()])
      // Archived images stay out of the active gallery — fully
      // preserved, restorable, exactly like archived patients/implants.
      setImages(imgs.filter((i) => i.is_active !== false))
      setPatients(pats)
    } catch (err) {
      console.error('Error loading radiology:', err)
      showToast('error', 'خطا در بارگذاری تصاویر رادیولوژی')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])
  const ptr = usePullToRefresh(async () => {
    await loadData()
  })

  // ===========================================================================
  // Derived Data & Fast Lookups
  // ===========================================================================

  const patientMap = useMemo(() => new Map(patients.map((p) => [p.id, p])), [patients])

  const quickCounts = useMemo(() => {
    const total = images.length
    const panoramic = images.filter((i) => i.image_type === 'panoramic').length
    const periapical = images.filter((i) => i.image_type === 'periapical').length
    const cbct = images.filter((i) => i.image_type === 'cbct').length
    const bitewing = images.filter((i) => i.image_type === 'bitewing').length
    const cephalometric = images.filter((i) => i.image_type === 'cephalometric').length
    const other = images.filter(
      (i) => !['panoramic', 'periapical', 'cbct', 'bitewing', 'cephalometric'].includes(i.image_type || '')
    ).length
    return { all: total, panoramic, periapical, cbct, bitewing, cephalometric, other }
  }, [images])

  const filteredImages = useMemo(() => {
    return images.filter((img) => {
      if (searchQuery) {
        const pat = patientMap.get(img.patient_id)
        const name = pat ? `${pat.first_name} ${pat.last_name}` : ''
        const fileNum = pat?.file_number || ''
        const desc = img.description || ''
        const tooth = img.tooth_number ? `${img.tooth_number} دندان ${toothLabel(img.tooth_number)}` : ''
        const meta = getTypeMeta(img.image_type)
        const typeStr = `${meta.label} ${meta.value}`
        const notes = img.notes || ''
        const q = searchQuery.toLowerCase().trim()

        const matches =
          name.toLowerCase().includes(q) ||
          fileNum.toLowerCase().includes(q) ||
          `#${fileNum}`.toLowerCase().includes(q) ||
          desc.toLowerCase().includes(q) ||
          tooth.toLowerCase().includes(q) ||
          typeStr.toLowerCase().includes(q) ||
          notes.toLowerCase().includes(q)

        if (!matches) return false
      }

      if (quickFilter !== 'all') {
        if (quickFilter === 'other') {
          if (['panoramic', 'periapical', 'cbct', 'bitewing', 'cephalometric'].includes(img.image_type || ''))
            return false
        } else if (img.image_type !== quickFilter) {
          return false
        }
      }

      if (filterType && img.image_type !== filterType) return false
      return true
    })
  }, [images, patientMap, searchQuery, quickFilter, filterType])

  const stats = useMemo(() => {
    const total = images.length
    const panoramic = images.filter((i) => i.image_type === 'panoramic').length
    const periapical = images.filter((i) => i.image_type === 'periapical').length
    const thisMonth = images.filter((i) => {
      if (!i.taken_at) return false
      const d = new Date(i.taken_at)
      const now = new Date()
      return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear()
    }).length
    return { total, panoramic, periapical, thisMonth }
  }, [images])

  const typeDistributionChart = useMemo(() => {
    const counts: Record<string, number> = {}
    images.forEach((i) => {
      const label = getTypeMeta(i.image_type).label
      counts[label] = (counts[label] || 0) + 1
    })
    return Object.entries(counts).map(([name, value]) => ({ name, value }))
  }, [images])

  const typeCounts = useMemo(() => {
    const counts: Record<string, number> = {}
    images.forEach((i) => {
      const key = i.image_type || 'other'
      counts[key] = (counts[key] || 0) + 1
    })
    return counts
  }, [images])

  // ===========================================================================
  // Helpers
  // ===========================================================================

  const patientName = (img: RadiologyImage) => {
    const pat = patientMap.get(img.patient_id)
    return pat ? `${pat.first_name} ${pat.last_name}` : 'نامشخص'
  }

  const patientPhone = (img: RadiologyImage) => {
    const pat = patientMap.get(img.patient_id)
    return pat?.phone || null
  }

  // ===========================================================================
  // Table View Renderer (Standardized with Patients.tsx, Laboratory.tsx & Billing.tsx)
  // ===========================================================================

  const renderRadiologyTable = () => {
    return (
      <div className="overflow-x-auto rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs">
        <table className="w-full text-right border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-100 dark:border-slate-800 bg-slate-50/75 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 font-bold">
              <th className="py-3 px-3 w-10 text-center">
                <button
                  type="button"
                  onClick={handleSelectAllRad}
                  className="w-5 h-5 rounded flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                  title={selectedRadIds.size === filteredImages.length ? 'لغو انتخاب همه' : 'انتخاب همه'}
                >
                  {selectedRadIds.size > 0 && selectedRadIds.size === filteredImages.length ? (
                    <CheckSquare size={16} className="text-primary-600 dark:text-primary-400" />
                  ) : (
                    <Square size={16} />
                  )}
                </button>
              </th>
              <th className="py-3 px-3">پیش‌نمایش</th>
              <th className="py-3 px-3">بیمار / پرونده</th>
              <th className="py-3 px-3">نوع تصویر</th>
              <th className="py-3 px-3">موضع / دندان</th>
              <th className="py-3 px-3">تاریخ ثبت</th>
              <th className="py-3 px-3">توضیحات و یادداشت</th>
              <th className="py-3 px-3 text-center">عملیات</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {filteredImages.map((img) => {
              const meta = getTypeMeta(img.image_type)
              const pat = patientMap.get(img.patient_id)
              const pName = pat ? `${pat.first_name} ${pat.last_name}` : 'نامشخص'
              const initials = pat ? ((pat.first_name?.[0] || '') + (pat.last_name?.[0] || '')).trim() || 'ر' : 'ر'
              const isSelected = selectedRadIds.has(img.id)
              const phone = pat?.phone
              const cleanPhone = phone ? phone.replace(/\D/g, '').replace(/^0/, '98') : null

              return (
                <tr
                  key={img.id}
                  className={`hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors ${
                    isSelected ? 'bg-primary-50/20 dark:bg-primary-950/20' : ''
                  }`}
                >
                  {/* Select Checkbox */}
                  <td className="py-3 px-3 text-center">
                    <button
                      type="button"
                      onClick={() => handleToggleRadSelect(img.id)}
                      className="w-5 h-5 rounded flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                    >
                      {isSelected ? (
                        <CheckSquare size={16} className="text-primary-600 dark:text-primary-400" />
                      ) : (
                        <Square size={16} />
                      )}
                    </button>
                  </td>

                  {/* Thumbnail */}
                  <td className="py-3 px-3">
                    <button
                      type="button"
                      onClick={() => setSelectedImage(img)}
                      className="w-14 h-11 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 overflow-hidden flex items-center justify-center hover:ring-2 hover:ring-primary-500 transition-all cursor-pointer group shrink-0 relative"
                      title="مشاهده در نمایشگر تشخیصی"
                    >
                      {img.image_url ? (
                        <img
                          src={img.image_url}
                          alt={img.description || ''}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                        />
                      ) : (
                        <Image size={18} className="text-slate-400" />
                      )}
                      <div className="absolute inset-0 bg-black/0 group-hover:bg-black/25 flex items-center justify-center transition-colors">
                        <ZoomIn size={14} className="text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                      </div>
                    </button>
                  </td>

                  {/* Patient Info */}
                  <td className="py-3 px-3">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          h.tap()
                          if (img.patient_id) navigate(`/patients/${img.patient_id}`)
                        }}
                        className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-full bg-gradient-to-br from-sky-600 to-blue-700 text-white flex items-center justify-center text-xs font-bold shadow-xs cursor-pointer hover:scale-105 active:scale-95 transition-transform shrink-0"
                        title="مشاهده پرونده کامل بیمار"
                      >
                        {initials}
                      </button>
                      <div>
                        <button
                          type="button"
                          onClick={() => {
                            h.tap()
                            if (img.patient_id) navigate(`/patients/${img.patient_id}`)
                          }}
                          className="font-bold text-slate-800 dark:text-slate-100 hover:text-primary-600 dark:hover:text-primary-400 hover:underline cursor-pointer block text-right"
                        >
                          {pName}
                        </button>
                        {pat?.file_number && (
                          <span
                            onClick={() => {
                              h.tap()
                              if (img.patient_id) navigate(`/patients/${img.patient_id}`)
                            }}
                            className="inline-flex items-center gap-0.5 text-2xs font-mono font-bold text-slate-500 dark:text-slate-400 hover:text-primary-600 cursor-pointer"
                            dir="ltr"
                          >
                            <span>#{toPersianDigits(pat.file_number)}</span>
                          </span>
                        )}
                      </div>
                    </div>
                  </td>

                  {/* Image Type */}
                  <td className="py-3 px-3">
                    <Badge color={meta.color}>{meta.label}</Badge>
                  </td>

                  {/* Tooth / Palmer Notation */}
                  <td className="py-3 px-3 font-medium">
                    {img.tooth_number ? (
                      <button
                        type="button"
                        onClick={() => {
                          h.tap()
                          if (img.patient_id)
                            navigate(`/patients/${img.patient_id}`, { state: { initialTab: 'teeth' } })
                        }}
                        className="text-primary-600 dark:text-primary-400 hover:underline cursor-pointer font-bold inline-flex items-center gap-1"
                        title="مشاهده چارت دندانی در پرونده بیمار"
                      >
                        <Smile size={13} />
                        <span>دندان {toothLabel(img.tooth_number)}</span>
                      </button>
                    ) : (
                      <span className="text-slate-400">-</span>
                    )}
                  </td>

                  {/* Date */}
                  <td className="py-3 px-3 text-slate-600 dark:text-slate-300 font-mono text-2xs">
                    {img.taken_at ? toJalaliDisplay(img.taken_at) : toJalaliDisplay(img.created_at)}
                  </td>

                  {/* Description / Notes */}
                  <td className="py-3 px-3 max-w-[200px]">
                    {img.description ? (
                      <span className="text-slate-700 dark:text-slate-200 line-clamp-1" title={img.description}>
                        {img.description}
                      </span>
                    ) : img.notes ? (
                      <span className="text-slate-400 italic line-clamp-1" title={img.notes}>
                        {img.notes}
                      </span>
                    ) : (
                      <span className="text-slate-400">-</span>
                    )}
                  </td>

                  {/* Sterile Glove-Friendly Actions */}
                  <td className="py-3 px-3 text-center">
                    <div className="flex items-center justify-center gap-1.5">
                      {/* Direct 1-Click Phone Dialer */}
                      {pat?.phone && (
                        <a
                          href={`tel:${pat.phone.replace(/\s+/g, '')}`}
                          className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-primary-600 bg-primary-50 dark:bg-primary-950/40 hover:bg-primary-100 dark:hover:bg-primary-900/60 transition-colors press-scale cursor-pointer touch-manipulation"
                          title={`تماس تلفنی مستقیم با ${pName} (${pat.phone})`}
                          aria-label={`تماس با ${pName}`}
                        >
                          <Phone size={15} />
                        </a>
                      )}

                      {/* Diagnostic Viewer */}
                      <button
                        type="button"
                        onClick={() => setSelectedImage(img)}
                        className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-primary-600 dark:text-primary-400 bg-primary-50/50 hover:bg-primary-100 dark:hover:bg-primary-950/40 transition-colors press-scale cursor-pointer touch-manipulation"
                        title="نمایشگر تشخیصی"
                        aria-label="نمایشگر تشخیصی"
                      >
                        <Eye size={15} />
                      </button>

                      {/* Download */}
                      {img.image_url && (
                        <a
                          href={img.image_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 transition-colors press-scale touch-manipulation"
                          title="دانلود فایل تصویر"
                          aria-label="دانلود فایل تصویر"
                        >
                          <Download size={15} />
                        </a>
                      )}

                      {/* WhatsApp Share */}
                      {cleanPhone && (
                        <button
                          type="button"
                          onClick={() => {
                            chimes.playPop()
                            const waText = `سلام ${pName} عزیز،\nتصویر رادیولوژی شما در کلینیک دندانپزشکی مینادنت:\nنوع رادیولوژی: ${meta.label}${img.tooth_number ? `\nشماره دندان: ${toothLabel(img.tooth_number)}` : ''}\nتاریخ: ${toJalaliStringPretty(img.taken_at || img.created_at)}${img.image_url ? `\nلینک تصویر:\n${img.image_url}` : ''}\nبا آرزوی تندرستی - کلینیک مینادنت`
                            window.open(`https://wa.me/${cleanPhone}?text=${encodeURIComponent(waText)}`, '_blank')
                          }}
                          className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-emerald-600 dark:text-emerald-400 bg-emerald-50/50 hover:bg-emerald-100 dark:hover:bg-emerald-950/40 transition-colors press-scale cursor-pointer touch-manipulation"
                          title="ارسال در واتساپ"
                          aria-label="ارسال در واتساپ"
                        >
                          <MessageSquare size={15} />
                        </button>
                      )}

                      {/* Edit */}
                      <button
                        type="button"
                        onClick={() => openEditImageModal(img)}
                        className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-amber-600 dark:text-amber-400 bg-amber-50/50 hover:bg-amber-100 dark:hover:bg-amber-950/40 transition-colors press-scale cursor-pointer touch-manipulation"
                        title="ویرایش مشخصات تصویر"
                        aria-label="ویرایش مشخصات تصویر"
                      >
                        <Edit2 size={15} />
                      </button>

                      {/* Archive */}
                      <button
                        type="button"
                        onClick={() => handleDeleteImage(img)}
                        className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-rose-600 dark:text-rose-400 bg-rose-50/50 hover:bg-rose-100 dark:hover:bg-rose-950/40 transition-colors press-scale cursor-pointer touch-manipulation"
                        title="آرشیو تصویر"
                        aria-label="آرشیو تصویر"
                      >
                        <Archive size={15} />
                      </button>
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    )
  }

  // ===========================================================================
  // Render
  // ===========================================================================

  if (loading) {
    return (
      <div className="space-y-4" aria-busy="true" aria-live="polite">
        <div className="skeleton h-12 rounded-xl" />
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="skeleton h-32 rounded-2xl" />
          ))}
        </div>
      </div>
    )
  }

  return (
    <div
      className="space-y-4"
      {...ptr.handlers}
    >
      {ptr.pullDistance > 0 && (
        <div className="pull-indicator" style={{ opacity: ptr.isRefreshing ? 1 : ptr.pullProgress, top: -4 }}>
          <div className="flex flex-col items-center gap-1">
            <div
              className={`w-7 h-7 rounded-full border-2 border-teal-300 dark:border-teal-600 border-t-teal-600 dark:border-t-teal-400 ${ptr.isRefreshing ? 'animate-spin' : ''}`}
              style={{ transform: `scale(${0.6 + ptr.pullProgress * 0.4})` }}
            />
            <span className="text-2xs text-teal-600 font-medium">
              {ptr.isRefreshing ? 'در حال به‌روزرسانی...' : 'برای به‌روزرسانی بکشید'}
            </span>
          </div>
        </div>
      )}
      {/* Obsidian & Ivory Pro Radiology Hero Header */}
      <section
        data-testid="floot-radiology-hero"
        className="obsidian-hero-banner relative overflow-hidden p-3.5 sm:p-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-amber-400/15 border border-amber-300/30 shadow-inner flex items-center justify-center text-amber-200 shrink-0">
              <GlyphRadiology size={20} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-base sm:text-xl font-black text-white tracking-tight">
                  رادیولوژی و تصویربرداری تشخیصی
                </h1>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-2xs font-extrabold bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
                  <ShieldCheck size={11} strokeWidth={2.6} />
                  <span>آرشیو DICOM / PACS</span>
                </span>
              </div>
              <p className="text-xs text-stone-300/85 font-medium line-clamp-1 mt-0.5">
                آرشیو تصاویر OPG، پری‌اپیکال، CBCT، تگ‌گذاری دندانی و خروجی ZIP
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={openUploadModal}
              className="flex-1 sm:flex-initial min-h-[44px] px-4 py-2 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs shadow-sm press-scale cursor-pointer flex items-center justify-center gap-1.5 shrink-0 touch-manipulation"
              aria-label="ثبت جدید تصویر رادیولوژی"
            >
              <Plus size={16} strokeWidth={2.6} />
              <span>+ ثبت جدید</span>
            </button>
          </div>
        </div>
      </section>

      {/* ═══ Dentify Pro Tinted Pastel Metric Capsules (Visible on Mobile & Desktop) ═══ */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3" data-testid="radiology-quick-stats">
        <div className="p-3 sm:p-3.5 rounded-2xl bg-indigo-100/90 dark:bg-indigo-950/60 border border-indigo-200/80 dark:border-indigo-800/60 flex flex-col items-center justify-center text-center shadow-xs">
          <span className="text-2xs font-extrabold text-indigo-800 dark:text-indigo-300 mb-0.5">کل تصاویر</span>
          <span className="text-base sm:text-xl font-black text-indigo-950 dark:text-indigo-100 font-mono">
            {formatNumber(stats.total)} <span className="text-2xs font-medium">تصویر</span>
          </span>
        </div>
        <div className="p-3 sm:p-3.5 rounded-2xl bg-sky-100/90 dark:bg-sky-950/60 border border-sky-200/80 dark:border-sky-800/60 flex flex-col items-center justify-center text-center shadow-xs">
          <span className="text-2xs font-extrabold text-sky-800 dark:text-sky-300 mb-0.5">پانورامیک OPG</span>
          <span className="text-base sm:text-xl font-black text-sky-950 dark:text-sky-100 font-mono">
            {formatNumber(stats.panoramic)} <span className="text-2xs font-medium">تصویر</span>
          </span>
        </div>
        <div className="p-3 sm:p-3.5 rounded-2xl bg-teal-100/90 dark:bg-teal-950/60 border border-teal-200/80 dark:border-teal-800/60 flex flex-col items-center justify-center text-center shadow-xs">
          <span className="text-2xs font-extrabold text-teal-800 dark:text-teal-300 mb-0.5">پری‌اپیکال PA</span>
          <span className="text-base sm:text-xl font-black text-teal-950 dark:text-teal-100 font-mono">
            {formatNumber(stats.periapical)} <span className="text-2xs font-medium">تصویر</span>
          </span>
        </div>
        <div className="p-3 sm:p-3.5 rounded-2xl bg-purple-100/90 dark:bg-purple-950/60 border border-purple-200/80 dark:border-purple-800/60 flex flex-col items-center justify-center text-center shadow-xs">
          <span className="text-2xs font-extrabold text-purple-800 dark:text-purple-300 mb-0.5">تصاویر این ماه</span>
          <span className="text-base sm:text-xl font-black text-purple-950 dark:text-purple-100 font-mono">
            {formatNumber(stats.thisMonth)} <span className="text-2xs font-medium">تصویر</span>
          </span>
        </div>
      </div>

      {/* Quick Type Filter Pills */}
      <div
        data-testid="floot-radiology-pills"
        className="scroll-rail-affordance flex items-center gap-1.5 overflow-x-auto dock-scroll no-scrollbar -mx-1 px-1 py-1"
      >
        <button
          type="button"
          onClick={() => {
            h.select()
            setQuickFilter('all')
          }}
          className={`flex items-center gap-1.5 px-3 py-2 min-h-[44px] rounded-xl text-xs font-bold shrink-0 press-scale transition-all cursor-pointer ${
            quickFilter === 'all'
              ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-xs font-black'
              : 'bg-white dark:bg-slate-900/90 text-slate-800 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white border border-slate-200/90 dark:border-slate-700/80 font-bold shadow-2xs'
          }`}
        >
          <span>همه تصاویر</span>
          <span className="text-2xs font-mono px-1.5 py-0.5 rounded-full bg-black/10 dark:bg-white/10">
            {toPersianDigits(quickCounts.all)}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            h.select()
            setQuickFilter('panoramic')
          }}
          className={`flex items-center gap-1.5 px-3 py-2 min-h-[44px] rounded-xl text-xs font-bold shrink-0 press-scale transition-all cursor-pointer ${
            quickFilter === 'panoramic'
              ? 'bg-blue-600 text-white shadow-xs'
              : 'bg-blue-50 dark:bg-blue-950/40 text-blue-800 dark:text-blue-300 border border-blue-200/80 hover:bg-blue-100'
          }`}
        >
          <Camera size={14} />
          <span>پانورامیک OPG ({toPersianDigits(quickCounts.panoramic)})</span>
        </button>

        <button
          type="button"
          onClick={() => {
            h.select()
            setQuickFilter('periapical')
          }}
          className={`flex items-center gap-1.5 px-3 py-2 min-h-[44px] rounded-xl text-xs font-bold shrink-0 press-scale transition-all cursor-pointer ${
            quickFilter === 'periapical'
              ? 'bg-purple-600 text-white shadow-xs'
              : 'bg-purple-50 dark:bg-purple-950/40 text-purple-800 dark:text-purple-300 border border-purple-200/80 hover:bg-purple-100'
          }`}
        >
          <Smile size={14} />
          <span>پری‌اپیکال PA ({toPersianDigits(quickCounts.periapical)})</span>
        </button>

        <button
          type="button"
          onClick={() => {
            h.select()
            setQuickFilter('cbct')
          }}
          className={`flex items-center gap-1.5 px-3 py-2 min-h-[44px] rounded-xl text-xs font-bold shrink-0 press-scale transition-all cursor-pointer ${
            quickFilter === 'cbct'
              ? 'bg-rose-600 text-white shadow-xs'
              : 'bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300 border border-rose-200/80 hover:bg-rose-100'
          }`}
        >
          <ZoomIn size={14} />
          <span>سه‌بعدی CBCT ({toPersianDigits(quickCounts.cbct)})</span>
        </button>

        <button
          type="button"
          onClick={() => {
            h.select()
            setQuickFilter('bitewing')
          }}
          className={`flex items-center gap-1.5 px-3 py-2 min-h-[44px] rounded-xl text-xs font-bold shrink-0 press-scale transition-all cursor-pointer ${
            quickFilter === 'bitewing'
              ? 'bg-indigo-600 text-white shadow-xs'
              : 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-800 dark:text-indigo-300 border border-indigo-200/80 hover:bg-indigo-100'
          }`}
        >
          <Image size={14} />
          <span>بایت‌وینگ ({toPersianDigits(quickCounts.bitewing)})</span>
        </button>

        <button
          type="button"
          onClick={() => {
            h.select()
            setQuickFilter('cephalometric')
          }}
          className={`flex items-center gap-1.5 px-3 py-2 min-h-[44px] rounded-xl text-xs font-bold shrink-0 press-scale transition-all cursor-pointer ${
            quickFilter === 'cephalometric'
              ? 'bg-amber-600 text-white shadow-xs'
              : 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200/80 hover:bg-amber-100'
          }`}
        >
          <Smile size={14} />
          <span>سفالومتریک ({toPersianDigits(quickCounts.cephalometric)})</span>
        </button>

        {quickCounts.other > 0 && (
          <button
            type="button"
            onClick={() => {
              h.select()
              setQuickFilter('other')
            }}
            className={`flex items-center gap-1.5 px-3 py-2 min-h-[44px] rounded-xl text-xs font-bold shrink-0 press-scale transition-all cursor-pointer ${
              quickFilter === 'other'
                ? 'bg-slate-700 text-white shadow-xs'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-200'
            }`}
          >
            <span>سایر ({toPersianDigits(quickCounts.other)})</span>
          </button>
        )}
      </div>

      {/* Filters Toolbar */}
      <Card className="p-2.5 sm:p-4">
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <div className={`relative flex-1 min-w-[200px] ${showMobileSearch || searchQuery ? 'block' : 'hidden sm:block'}`}>
            <Search size={16} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="جستجوی رادیولوژی"
              placeholder="جستجوی بیمار، شماره پرونده (#)، دندان، نوع یا توضیحات..."
              className="w-full pr-10 pl-3 py-2 min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-base sm:text-xs font-bold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-primary-400"
            />
          </div>

          <button
            type="button"
            onClick={() => {
              h.tap()
              setShowMobileSearch((v) => !v)
            }}
            aria-label="جستجو"
            aria-expanded={showMobileSearch}
            className={`sm:hidden w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center border transition-all press-scale touch-manipulation ${
              showMobileSearch || searchQuery
                ? 'bg-primary-600 text-white border-primary-600 shadow-xs'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
            }`}
          >
            <Search size={17} />
          </button>

          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            aria-label="فیلتر نوع تصویر رادیولوژی"
            className="px-3 py-2 min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-base sm:text-xs font-bold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-primary-400"
          >
            <option value="">همه انواع تصویر</option>
            {imageTypes.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>

          {/* Dual View Modes Toggler: Grid vs Table */}
          <div className="flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shrink-0">
            <button
              type="button"
              onClick={() => handleViewModeChange('grid')}
              aria-label="نمای کارتی"
              title="نمای کارتی"
              className={`w-11 h-11 rounded-lg flex items-center justify-center transition-all press-scale cursor-pointer touch-manipulation ${
                viewMode === 'grid'
                  ? 'bg-white dark:bg-slate-700 text-primary-600 dark:text-primary-400 shadow-xs font-bold'
                  : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200'
              }`}
            >
              <LayoutGrid size={16} />
            </button>
            <button
              type="button"
              onClick={() => handleViewModeChange('table')}
              aria-label="نمای جدولی"
              title="نمای جدولی"
              className={`w-11 h-11 rounded-lg flex items-center justify-center transition-all press-scale cursor-pointer touch-manipulation ${
                viewMode === 'table'
                  ? 'bg-white dark:bg-slate-700 text-primary-600 dark:text-primary-400 shadow-xs font-bold'
                  : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200'
              }`}
            >
              <List size={16} />
            </button>
          </div>

          {(searchQuery || filterType || quickFilter !== 'all') && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setSearchQuery('')
                setFilterType('')
                setQuickFilter('all')
              }}
            >
              پاک کردن
            </Button>
          )}
        </div>
      </Card>

      <div className={`grid grid-cols-1 ${viewMode === 'table' ? 'lg:grid-cols-1' : 'lg:grid-cols-3'} gap-6`}>
        {/* Image Grid or Table */}
        <Card className={`p-5 ${viewMode === 'table' ? 'lg:col-span-1' : 'lg:col-span-2'}`}>
          <div
            data-testid="floot-radiology-section-header"
            className="flex items-center justify-between gap-3 mb-4 flex-wrap"
          >
            <div className="flex items-center gap-2">
              <h2 className="text-base font-black text-slate-800 dark:text-slate-100 flex items-center gap-2">
                <span>گالری رادیولوژی</span>
                <span className="text-xs font-bold text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 rounded-full">
                  {toPersianDigits(filteredImages.length)} تصویر ثبت‌شده
                </span>
              </h2>
              <button
                type="button"
                data-testid="radiology-quick-add"
                onClick={openUploadModal}
                className="min-h-[44px] px-3 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/40 dark:hover:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 text-xs font-black flex items-center gap-1 cursor-pointer press-scale"
              >
                <Plus size={13} strokeWidth={2.6} />
                <span>+ افزودن</span>
              </button>
            </div>
            <div className="flex items-center gap-2">
              {filteredImages.length > 0 && (
                <button
                  onClick={handleSelectAllRad}
                  className="min-h-[44px] px-3 py-2 rounded-xl text-xs font-medium bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 flex items-center gap-1 cursor-pointer press-scale"
                  title={selectedRadIds.size === filteredImages.length ? 'لغو انتخاب همه' : 'انتخاب همه تصاویر جاری'}
                >
                  {selectedRadIds.size === filteredImages.length ? (
                    <CheckSquare size={14} className="text-primary-600" />
                  ) : (
                    <Square size={14} />
                  )}
                  <span>{selectedRadIds.size === filteredImages.length ? 'لغو انتخاب' : 'انتخاب همه'}</span>
                </button>
              )}
              <Button
                size="sm"
                variant="secondary"
                disabled={zippingArchive}
                onClick={() => handleDownloadZip(false)}
                className="text-xs flex items-center gap-1 text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800"
                title="دانلود تمامی تصاویر فیلترشده در یک فایل ZIP"
              >
                {zippingArchive ? <Spinner size={12} /> : <Download size={14} />}
                دانلود ZIP
              </Button>
            </div>
          </div>

          {/* Progress Alert for ZIP Archive */}
          {zippingArchive && (
            <div className="flex items-center gap-2 p-3 mb-4 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-xl text-xs text-emerald-800 dark:text-emerald-200 animate-pulse">
              <Spinner size={16} />
              <span className="font-medium">{zipProgressText || 'در حال بسته‌بندی فایل ZIP...'}</span>
            </div>
          )}

          {/* Sticky Batch Actions Bar */}
          {selectedRadIds.size > 0 && (
            <div className="sticky top-4 z-20 mb-4 flex items-center justify-between gap-3 p-3 rounded-2xl bg-slate-900 text-white shadow-lg border border-slate-700 flex-wrap">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-primary-400 animate-pulse" />
                <span className="text-xs font-bold">{toPersianDigits(selectedRadIds.size)} تصویر انتخاب شده</span>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <Button
                  size="sm"
                  variant="secondary"
                  className="text-xs !bg-slate-800 !text-slate-100 hover:!bg-slate-700 border-slate-600 flex items-center gap-1.5"
                  onClick={() => {
                    setBatchToothInput('')
                    setBatchTypeInput('')
                    setBatchTagModalOpen(true)
                  }}
                >
                  <Tags size={14} /> برچسب‌گذاری دسته‌ای
                </Button>
                <Button
                  size="sm"
                  variant="primary"
                  disabled={zippingArchive}
                  onClick={() => handleDownloadZip(true)}
                  className="text-xs flex items-center gap-1.5"
                >
                  {zippingArchive ? <Spinner size={14} /> : <Download size={14} />}
                  دانلود ZIP انتخابی
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-xs !text-slate-300 hover:!text-white hover:!bg-slate-800"
                  onClick={() => setSelectedRadIds(new Set())}
                >
                  لغو
                </Button>
              </div>
            </div>
          )}

          {filteredImages.length === 0 ? (
            <EmptyState
              icon={<Image size={56} />}
              title="تصویری یافت نشد"
              description="تصاویر رادیولوژی بیماران در اینجا نمایش داده می‌شوند"
            />
          ) : viewMode === 'table' ? (
            renderRadiologyTable()
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {filteredImages.map((img) => {
                const meta = getTypeMeta(img.image_type)
                const isSelected = selectedRadIds.has(img.id)
                const pat = patientMap.get(img.patient_id)
                const pName = pat ? `${pat.first_name} ${pat.last_name}` : 'نامشخص'
                const initials = pat ? ((pat.first_name?.[0] || '') + (pat.last_name?.[0] || '')).trim() || 'ر' : 'ر'
                const phone = pat?.phone
                const cleanPhone = phone ? phone.replace(/\D/g, '').replace(/^0/, '98') : null

                return (
                  <div
                    key={img.id}
                    data-testid="floot-radiology-card"
                    role="button"
                    tabIndex={0}
                    aria-label={`مشاهده تصویر رادیولوژی ${img.description || meta?.label || ''}`.trim()}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        setSelectedImage(img)
                      }
                    }}
                    className={`rounded-2xl border overflow-hidden transition-all-smooth cursor-pointer relative focus:outline-none focus:ring-2 focus:ring-primary-400 bg-white dark:bg-slate-900 ${
                      isSelected
                        ? 'ring-2 ring-primary-500 border-primary-500 bg-primary-50/10'
                        : 'border-slate-100 dark:border-slate-800 hover:card-shadow-lg'
                    }`}
                    onClick={() => setSelectedImage(img)}
                  >
                    {/* Selection Checkbox */}
                    <div
                      className="absolute top-2 right-2 z-10"
                      onClick={(e) => {
                        e.stopPropagation()
                        handleToggleRadSelect(img.id)
                      }}
                    >
                      <button
                        type="button"
                        aria-label={isSelected ? 'لغو انتخاب تصویر' : 'انتخاب تصویر جهت عملیات دسته‌ای'}
                        aria-pressed={isSelected}
                        className={`w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center transition-all ${
                          isSelected
                            ? 'bg-primary-700 text-white shadow-sm'
                            : 'bg-black/50 text-white/90 hover:bg-black/70'
                        }`}
                        title={isSelected ? 'لغو انتخاب' : 'انتخاب تصویر جهت عملیات دسته‌ای'}
                      >
                        {isSelected ? <CheckSquare size={15} /> : <Square size={15} />}
                      </button>
                    </div>

                    {/* Image placeholder / Preview */}
                    <div className="aspect-video bg-gradient-to-br from-slate-100 to-slate-200 dark:from-slate-800 dark:to-slate-900 flex items-center justify-center relative overflow-hidden group">
                      {img.image_url ? (
                        <img
                          src={img.image_url}
                          alt={img.description || ''}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      ) : (
                        <Image size={40} className="text-slate-400" />
                      )}
                      <div className="absolute top-2 left-2">
                        <Badge color={meta.color}>{meta.label}</Badge>
                      </div>
                      <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 flex items-center justify-center transition-colors">
                        <ZoomIn
                          size={20}
                          className="text-white opacity-0 group-hover:opacity-100 transition-opacity drop-shadow-md"
                        />
                      </div>
                    </div>

                    <div className="p-3" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center gap-2.5 mb-2">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            h.tap()
                            if (img.patient_id) navigate(`/patients/${img.patient_id}`)
                          }}
                          className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-full bg-gradient-to-br from-sky-600 to-blue-700 text-white font-bold text-xs flex items-center justify-center shadow-xs cursor-pointer hover:scale-105 active:scale-95 transition-transform shrink-0"
                          title="مشاهده پرونده کامل بیمار"
                          aria-label={`پرونده ${pName}`}
                        >
                          {initials}
                        </button>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <button
                              type="button"
                              onClick={() => {
                                h.tap()
                                if (img.patient_id) navigate(`/patients/${img.patient_id}`)
                              }}
                              className="text-sm font-bold text-slate-800 dark:text-slate-100 hover:text-primary-600 dark:hover:text-primary-400 hover:underline text-right cursor-pointer truncate"
                              title="مشاهده پرونده کامل بیمار"
                            >
                              {pName}
                            </button>
                            {pat?.file_number && (
                              <button
                                type="button"
                                onClick={() => {
                                  h.tap()
                                  if (img.patient_id) navigate(`/patients/${img.patient_id}`)
                                }}
                                title="شماره پرونده بیمار"
                                className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded bg-slate-900 dark:bg-primary-950 text-white dark:text-primary-300 text-2xs font-mono font-bold hover:scale-105 active:scale-95 transition-all cursor-pointer"
                                dir="ltr"
                              >
                                <span>#{toPersianDigits(pat.file_number)}</span>
                              </button>
                            )}
                          </div>
                          <div className="flex items-center justify-between text-2xs text-slate-500 dark:text-slate-400 mt-0.5">
                            <span>
                              {img.tooth_number ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    h.tap()
                                    if (img.patient_id)
                                      navigate(`/patients/${img.patient_id}`, { state: { initialTab: 'teeth' } })
                                  }}
                                  className="text-primary-600 dark:text-primary-400 hover:underline font-bold cursor-pointer"
                                  title="مشاهده چارت دندانی"
                                >
                                  دندان {toothLabel(img.tooth_number)}
                                </button>
                              ) : (
                                <span className="text-slate-400">-</span>
                              )}
                            </span>
                            <span className="text-slate-400 font-mono">
                              {img.taken_at ? toJalaliDisplay(img.taken_at) : toJalaliDisplay(img.created_at)}
                            </span>
                          </div>
                        </div>
                      </div>

                      {img.description && (
                        <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-1 mb-2.5 bg-slate-50 dark:bg-slate-800/60 p-2 rounded-xl border border-slate-100 dark:border-slate-800">
                          {img.description}
                        </p>
                      )}

                      {/* Glove-Friendly Quick Action Buttons (Min 38px touch targets) */}
                      <div className="flex items-center justify-between gap-1 pt-2 border-t border-slate-100 dark:border-slate-800">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            h.tap()
                            setSelectedImage(img)
                          }}
                          className="flex-1 min-h-[44px] py-2 px-3 rounded-xl bg-primary-50 dark:bg-primary-950/40 text-primary-700 dark:text-primary-300 hover:bg-primary-100 text-xs font-bold flex items-center justify-center gap-1 transition-all press-scale cursor-pointer"
                          title="نمایشگر تشخیصی"
                        >
                          <Eye size={14} />
                          <span>مشاهده</span>
                        </button>

                        {/* Direct 1-Click Phone Dialer */}
                        {pat?.phone && (
                          <a
                            href={`tel:${pat.phone.replace(/\s+/g, '')}`}
                            onClick={(e) => e.stopPropagation()}
                            className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl bg-primary-50 dark:bg-primary-950/40 text-primary-700 dark:text-primary-300 hover:bg-primary-100 flex items-center justify-center transition-all press-scale cursor-pointer"
                            title={`تماس تلفنی مستقیم با ${pName} (${pat.phone})`}
                            aria-label={`تماس با ${pName}`}
                          >
                            <Phone size={15} />
                          </a>
                        )}

                        {img.image_url && (
                          <a
                            href={img.image_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 flex items-center justify-center transition-all press-scale"
                            title="دانلود فایل تصویر"
                          >
                            <Download size={14} />
                          </a>
                        )}

                        {cleanPhone && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              chimes.playPop()
                              const waText = `سلام ${pName} عزیز،\nتصویر رادیولوژی شما در کلینیک دندانپزشکی مینادنت:\nنوع رادیولوژی: ${meta.label}${img.tooth_number ? `\nشماره دندان: ${toothLabel(img.tooth_number)}` : ''}\nتاریخ: ${toJalaliStringPretty(img.taken_at || img.created_at)}${img.image_url ? `\nلینک تصویر:\n${img.image_url}` : ''}\nبا آرزوی تندرستی - کلینیک مینادنت`
                              window.open(`https://wa.me/${cleanPhone}?text=${encodeURIComponent(waText)}`, '_blank')
                            }}
                            className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 hover:bg-emerald-100 flex items-center justify-center transition-all press-scale cursor-pointer"
                            title="ارسال در واتساپ"
                          >
                            <MessageSquare size={14} />
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            h.tap()
                            openEditImageModal(img)
                          }}
                          className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 hover:bg-amber-100 flex items-center justify-center transition-all press-scale cursor-pointer"
                          title="ویرایش"
                        >
                          <Edit2 size={14} />
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            h.tap()
                            handleDeleteImage(img)
                          }}
                          className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 hover:bg-rose-100 flex items-center justify-center transition-all press-scale cursor-pointer"
                          title="آرشیو"
                        >
                          <Archive size={14} />
                        </button>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </Card>

        {/* Type Distribution Pie + Breakdown */}
        <div className={viewMode === 'table' ? 'grid grid-cols-1 md:grid-cols-2 gap-6' : 'space-y-6'}>
          <Card className="p-5">
            <h3 className="text-sm font-bold text-slate-800 mb-4">توزیع تصاویر بر اساس نوع</h3>
            {typeDistributionChart.length === 0 ? (
              <EmptyState icon={<Image size={56} />} title="داده‌ای موجود نیست" />
            ) : (
              <ResponsiveContainer width="100%" height={280}>
                <PieChart>
                  <Pie
                    data={typeDistributionChart}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={85}
                    label={(entry: any) => `${entry.name}: ${toPersianDigits(entry.value)}`}
                  >
                    {typeDistributionChart.map((_, i) => (
                      <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <RTooltip
                    formatter={(v: number) => formatNumber(v)}
                    contentStyle={{
                      direction: 'rtl',
                      fontSize: 12,
                      borderRadius: 12,
                      border: 'none',
                      boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            )}
          </Card>

          {/* Type breakdown list */}
          <Card className="p-5">
            <h3 className="text-sm font-bold text-slate-800 mb-3">تفکیک بر اساس نوع</h3>
            {imageTypes.map((t) => {
              const count = typeCounts[t.value] || 0
              const pct = stats.total > 0 ? Math.round((count / stats.total) * 100) : 0
              return (
                <div
                  key={t.value}
                  className="flex items-center justify-between py-2 border-b border-slate-50 last:border-0"
                >
                  <div className="flex items-center gap-2">
                    <Badge color={t.color}>{t.label}</Badge>
                  </div>
                  <div className="flex items-center gap-3 text-xs">
                    <span className="text-slate-600 font-medium">{toPersianDigits(count)} تصویر</span>
                    <span className="text-slate-400">{toPersianDigits(pct)}٪</span>
                  </div>
                </div>
              )
            })}
          </Card>
        </div>
      </div>

      {/* Image Detail Modal */}
      {selectedImage && (
        <Modal
          open={!!selectedImage}
          onClose={() => setSelectedImage(null)}
          title="نمایشگر تشخیصی تصویر رادیولوژی"
          size="xl"
        >
          <div className="space-y-4">
            {/* Diagnostic Radiology Viewer */}
            {selectedImage.image_url ? (
              <DentalRadiologyViewer
                imageUrl={selectedImage.image_url}
                title={`${patientName(selectedImage)} — ${getTypeMeta(selectedImage.image_type).label}`}
                toothNumber={selectedImage.tooth_number}
              />
            ) : (
              <div className="aspect-video bg-gradient-to-br from-slate-100 to-slate-200 dark:from-slate-800 dark:to-slate-900 rounded-xl flex items-center justify-center overflow-hidden">
                <Image size={48} className="text-slate-400" />
              </div>
            )}

            {/* Info grid */}
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-slate-50 dark:bg-slate-800 rounded-xl p-3">
                <p className="text-xs text-slate-400 flex items-center gap-1 mb-1">
                  <User size={12} /> بیمار
                </p>
                <button
                  type="button"
                  onClick={() => {
                    h.tap()
                    if (selectedImage.patient_id) navigate(`/patients/${selectedImage.patient_id}`)
                  }}
                  className="text-sm font-bold text-slate-800 dark:text-slate-100 hover:text-primary-600 dark:hover:text-primary-400 hover:underline cursor-pointer text-right"
                  title="مشاهده پرونده کامل بیمار"
                >
                  {patientName(selectedImage)}
                </button>
              </div>
              <div className="bg-slate-50 dark:bg-slate-800 rounded-xl p-3">
                <p className="text-xs text-slate-400 flex items-center gap-1 mb-1">
                  <Image size={12} /> نوع تصویر
                </p>
                <Badge color={getTypeMeta(selectedImage.image_type).color}>
                  {getTypeMeta(selectedImage.image_type).label}
                </Badge>
              </div>
              <div className="bg-slate-50 dark:bg-slate-800 rounded-xl p-3">
                <p className="text-xs text-slate-400 flex items-center gap-1 mb-1">
                  <Smile size={12} /> دندان
                </p>
                {selectedImage.tooth_number ? (
                  <button
                    type="button"
                    onClick={() => {
                      h.tap()
                      if (selectedImage.patient_id)
                        navigate(`/patients/${selectedImage.patient_id}`, { state: { initialTab: 'teeth' } })
                    }}
                    className="text-sm font-bold text-primary-600 dark:text-primary-400 hover:underline cursor-pointer text-right"
                    title="مشاهده چارت دندانی در پرونده"
                  >
                    {toothLabel(selectedImage.tooth_number)}
                  </button>
                ) : (
                  <p className="text-sm font-medium text-slate-800 dark:text-slate-200">-</p>
                )}
              </div>
              <div className="bg-slate-50 dark:bg-slate-800/70 border border-slate-100 dark:border-slate-700/60 rounded-xl p-3">
                <p className="text-xs text-slate-400 flex items-center gap-1 mb-1">
                  <Calendar size={12} /> تاریخ
                </p>
                <p className="text-sm font-medium text-slate-800 dark:text-slate-100">
                  {selectedImage.taken_at
                    ? toJalaliStringPretty(selectedImage.taken_at)
                    : toJalaliDisplay(selectedImage.created_at)}
                </p>
              </div>
            </div>

            {/* Description */}
            {selectedImage.description && (
              <div>
                <p className="text-xs text-slate-400 flex items-center gap-1 mb-1">
                  <FileText size={12} /> توضیحات
                </p>
                <p className="text-sm text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800/70 border border-slate-100 dark:border-slate-700/60 rounded-xl p-3">{selectedImage.description}</p>
              </div>
            )}

            {/* Notes */}
            {selectedImage.notes && (
              <div>
                <p className="text-xs text-slate-400 mb-1">یادداشت</p>
                <p className="text-sm text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/70 border border-slate-100 dark:border-slate-700/60 rounded-xl p-3">{selectedImage.notes}</p>
              </div>
            )}

            {/* Actions */}
            <div className="flex items-center gap-2 pt-2">
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  navigate(`/patients/${selectedImage.patient_id}`)
                  setSelectedImage(null)
                }}
              >
                <Eye size={14} className="inline ml-1" />
                مشاهده پرونده
              </Button>
              {selectedImage.image_url && (
                <a
                  href={selectedImage.image_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm transition-all-smooth"
                >
                  <Download size={14} />
                  دانلود
                </a>
              )}
              {(() => {
                const phone = patientPhone(selectedImage)
                const cleanPhone = phone ? phone.replace(/\D/g, '').replace(/^0/, '98') : null
                if (!cleanPhone) return null
                const typeLabel = getTypeMeta(selectedImage.image_type).label
                const pName = patientName(selectedImage)
                const waText = `سلام ${pName} عزیز،\nتصویر رادیولوژی شما در کلینیک دندانپزشکی مینادنت:\nنوع رادیولوژی: ${typeLabel}${selectedImage.tooth_number ? `\nشماره دندان: ${toothLabel(selectedImage.tooth_number)}` : ''}\nتاریخ: ${toJalaliStringPretty(selectedImage.taken_at || selectedImage.created_at)}${selectedImage.image_url ? `\nلینک تصویر:\n${selectedImage.image_url}` : ''}\nبا آرزوی تندرستی - کلینیک مینادنت`
                return (
                  <a
                    href={`https://wa.me/${cleanPhone}?text=${encodeURIComponent(waText)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-600 hover:bg-emerald-100 text-sm font-medium transition-all-smooth press-scale"
                    title="ارسال مشخصات تصویر در واتساپ"
                    onClick={() => chimes.playPop()}
                  >
                    <MessageSquare size={14} />
                    واتساپ
                  </a>
                )
              })()}
              <Button variant="secondary" size="sm" onClick={() => openEditImageModal(selectedImage)}>
                <Edit2 size={14} className="inline ml-1" />
                ویرایش
              </Button>
              <Button variant="danger" size="sm" onClick={() => handleDeleteImage(selectedImage)}>
                <Archive size={14} className="inline ml-1" />
                آرشیو
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Upload Wizard */}
      <Wizard
        open={uploadModalOpen}
        onClose={() => setUploadModalOpen(false)}
        title={editingImage ? 'ویرایش تصویر رادیولوژی' : 'ثبت تصویر رادیولوژی'}
        step={uploadWizardStep}
        onStepChange={setUploadWizardStep}
        onFinish={handleSaveImage}
        finishLabel={editingImage ? 'ذخیره تغییرات' : 'ثبت تصویر'}
        saving={savingImage}
        steps={[
          {
            label: 'بیمار و نوع',
            validate: () => (!uploadForm.patient_id ? 'انتخاب بیمار الزامی است' : null),
            content: (
              <>
                <PatientSelect
                  required
                  value={uploadForm.patient_id}
                  onChange={(v) => setUploadForm((p) => ({ ...p, patient_id: v }))}
                  patients={patients}
                />
                {uploadForm.patient_id && (
                  <div className="my-2">
                    <PatientAlerts
                      patient={patients.find((p) => p.id === uploadForm.patient_id) || null}
                      balance={null}
                    />
                  </div>
                )}
                <div className="grid grid-cols-2 gap-3">
                  <Select
                    label="نوع تصویر"
                    value={uploadForm.image_type}
                    onChange={(v) => setUploadForm((p) => ({ ...p, image_type: v }))}
                    options={imageTypes.map((t) => ({ value: t.value, label: t.label }))}
                  />
                  <ToothArchSelect
                    label="دندان"
                    value={uploadForm.tooth_number}
                    onChange={(v) => setUploadForm((p) => ({ ...p, tooth_number: v }))}
                    allowPrimary={false}
                  />
                </div>
              </>
            ),
          },
          {
            label: 'تصویر و تاریخ',
            // A radiology "image" record with no actual image_url is a
            // completely blank, useless entry — nothing to view, ever.
            validate: () => (!uploadForm.image_url.trim() ? 'آدرس تصویر الزامی است' : null),
            content: (
              <>
                <Input
                  label="آدرس تصویر (URL) *"
                  value={uploadForm.image_url}
                  onChange={(v) => setUploadForm((p) => ({ ...p, image_url: v }))}
                  placeholder="https://..."
                  dir="ltr"
                />
                <PersianDateInput
                  label="تاریخ تصویربرداری"
                  value={uploadForm.taken_at}
                  onChange={(v) => setUploadForm((p) => ({ ...p, taken_at: v }))}
                />
              </>
            ),
          },
          {
            label: 'توضیحات',
            content: (
              <>
                <Textarea
                  label="توضیحات"
                  value={uploadForm.description}
                  onChange={(v) => setUploadForm((p) => ({ ...p, description: v }))}
                  placeholder="توضیحات تصویر..."
                  rows={2}
                />
                <Textarea
                  label="یادداشت"
                  value={uploadForm.notes}
                  onChange={(v) => setUploadForm((p) => ({ ...p, notes: v }))}
                  placeholder="یادداشت..."
                  rows={2}
                />
              </>
            ),
          },
        ]}
      />
      {/* Batch Tag Modal */}
      {batchTagModalOpen && (
        <Modal
          open={batchTagModalOpen}
          onClose={() => setBatchTagModalOpen(false)}
          title={`برچسب‌گذاری دسته‌ای (${toPersianDigits(selectedRadIds.size)} تصویر)`}
          size="md"
        >
          <div className="p-4 space-y-4">
            <p className="text-xs text-slate-500">
              مشخصات زیر بر روی تمامی {toPersianDigits(selectedRadIds.size)} تصویر انتخاب‌شده اعمال خواهد شد:
            </p>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                شماره دندان یا دندان‌ها (اختیاری):
              </label>
              <Input
                value={batchToothInput}
                onChange={(v) => setBatchToothInput(v)}
                placeholder="مثال: 16 یا 14, 15, 16"
                dir="ltr"
              />
              <span className="text-2xs text-slate-400 mt-1 block">
                می‌توانید چند شماره دندان را با کاما جدا نمایید.
              </span>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                نوع تصویر (اختیاری):
              </label>
              <Select
                value={batchTypeInput}
                onChange={(v) => setBatchTypeInput(v)}
                options={[
                  { value: '', label: 'بدون تغییر' },
                  ...imageTypes.map((t) => ({ value: t.value, label: t.label })),
                ]}
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <Button variant="ghost" size="sm" onClick={() => setBatchTagModalOpen(false)}>
                انصراف
              </Button>
              <Button
                variant="primary"
                size="sm"
                disabled={savingBatchRad}
                onClick={handleApplyBatchTag}
                className="flex items-center gap-1.5"
              >
                {savingBatchRad ? <Spinner size={14} /> : <Tags size={14} />}
                اعمال برچسب‌ها بر روی تصاویر
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {ConfirmActionModal}
    </div>
  )
}
