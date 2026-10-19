/**
 * smartInventoryEngine.ts — Clinical Dental Inventory, FEFO & Expiry Safety Engine
 *
 * Implements dental material management standards (FDA UDI, ISO 13485, FEFO Principle):
 * 1. FEFO (First-Expired, First-Out): Auto-selects nearest-expiry batch to eliminate clinic waste.
 * 2. Hard-Stop on Expired Dental Materials (Local Anesthetics, Bonding Agents, Bone Grafts).
 * 3. 30-Day and 60-Day Proactive Expiry Warnings.
 * 4. UDI (Unique Device Identifier) & Lot tracking for implant fixtures and collagen membranes.
 * 5. Direct Clinical Material Costing per treatment encounter.
 */

export interface DentalMaterialBatch {
  batchId: string
  materialCode: string
  brandName: string
  lotNumber: string
  udiCode?: string // Unique Device Identifier
  quantityOnHand: number
  unitCostRials: number
  manufactureDate: string
  expiryDate: string // YYYY-MM-DD
  isQuarantined?: boolean
}

export interface MaterialDispatchResult {
  allowed: boolean
  dispatchedBatchId?: string
  dispatchedLotNumber?: string
  unitCostRials: number
  daysUntilExpiry: number
  warningFa?: string
  errorFa?: string
}

/**
 * Calculates remaining shelf-life days from an ISO date string.
 */
export function getDaysUntilExpiry(expiryDateStr: string, referenceDateStr = new Date().toISOString()): number {
  const exp = new Date(expiryDateStr).getTime()
  const ref = new Date(referenceDateStr).getTime()
  const diffMs = exp - ref
  return Math.floor(diffMs / (1000 * 60 * 60 * 24))
}

/**
 * Dispatches a material unit using the FEFO (First-Expired, First-Out) algorithm with safety stops.
 */
export function dispatchMaterialFefo(
  batches: DentalMaterialBatch[],
  referenceDate = new Date().toISOString()
): MaterialDispatchResult {
  const validBatches = batches.filter((b) => b.quantityOnHand > 0 && !b.isQuarantined)

  if (validBatches.length === 0) {
    return {
      allowed: false,
      unitCostRials: 0,
      daysUntilExpiry: 0,
      errorFa: 'موجودی ماده دندانپزشکی در انبار کلینیک صفر است.',
    }
  }

  // Sort by nearest expiration date first (FEFO)
  const sorted = [...validBatches].sort((a, b) => new Date(a.expiryDate).getTime() - new Date(b.expiryDate).getTime())
  const candidate = sorted[0]
  const daysLeft = getDaysUntilExpiry(candidate.expiryDate, referenceDate)

  // Hard stop on expired items
  if (daysLeft < 0) {
    return {
      allowed: false,
      unitCostRials: candidate.unitCostRials,
      daysUntilExpiry: daysLeft,
      errorFa: `خطای ایمنی بالینی: سری ساخت ${candidate.lotNumber} منقضی شده است (${Math.abs(daysLeft)} روز گذشته). مصرف روی یونیت اکیداً ممنوع است!`,
    }
  }

  let warningFa: string | undefined
  if (daysLeft <= 30) {
    warningFa = `هشدار فوری انقضا: سری ساخت ${candidate.lotNumber} کمتر از ۳۰ روز دیگر (${daysLeft} روز) منقضی می‌شود.`
  } else if (daysLeft <= 60) {
    warningFa = `یادآوری: سری ساخت ${candidate.lotNumber} دارای ${daysLeft} روز مهلت مصرف است.`
  }

  return {
    allowed: true,
    dispatchedBatchId: candidate.batchId,
    dispatchedLotNumber: candidate.lotNumber,
    unitCostRials: candidate.unitCostRials,
    daysUntilExpiry: daysLeft,
    warningFa,
  }
}

/**
 * Calculates direct consumable costs for a set of materials used in a dental encounter.
 */
export function calculateDirectEncounterMaterialCost(
  items: { materialCode: string; quantity: number; unitCostRials: number }[]
): { totalConsumableCostRials: number; itemsCount: number } {
  const total = items.reduce((sum, item) => sum + item.quantity * item.unitCostRials, 0)
  return {
    totalConsumableCostRials: total,
    itemsCount: items.length,
  }
}
