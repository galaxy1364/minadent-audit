/**
 * radiologyMemoryManager.ts — Heavy Imaging Memory Leaks & RevokeObjectURL Manager
 *
 * Prevents memory bloat and browser crashes on clinic tablets handling high-res OPG/CBCT/Periapical images:
 * 1. Automatic registration and tracking of Blob object URLs.
 * 2. LRU eviction cache that actively revokes URLs exceeding the operatory memory quota.
 * 3. Bulk cleanup on patient chart switch or unmount.
 */

export interface ManagedRadiologyImage {
  id: string
  url: string
  toothNumber?: number
  modality: 'OPG' | 'Periapical' | 'Bitewing' | 'CBCT'
  allocatedAt: number
}

export class RadiologyMemoryManager {
  private activeUrls: Map<string, ManagedRadiologyImage> = new Map()
  private maxConcurrentUrls: number
  private revokedCount = 0

  constructor(maxConcurrentUrls = 10) {
    this.maxConcurrentUrls = maxConcurrentUrls
  }

  /**
   * Registers a Blob URL or synthetic imaging URL into the managed pool.
   */
  registerImageUrl(
    id: string,
    url: string,
    modality: 'OPG' | 'Periapical' | 'Bitewing' | 'CBCT' = 'OPG',
    toothNumber?: number
  ): ManagedRadiologyImage {
    // If quota exceeded, evict the oldest image
    if (this.activeUrls.size >= this.maxConcurrentUrls) {
      this.evictOldest()
    }

    const item: ManagedRadiologyImage = {
      id,
      url,
      modality,
      toothNumber,
      allocatedAt: Date.now(),
    }

    this.activeUrls.set(url, item)
    return item
  }

  /**
   * Revokes a specific Blob URL and frees memory.
   */
  revokeUrl(url: string): boolean {
    if (this.activeUrls.has(url)) {
      this.activeUrls.delete(url)
      this.revokedCount++
      if (typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
        try {
          URL.revokeObjectURL(url)
        } catch {
          // In non-browser environments, safely ignore
        }
      }
      return true
    }
    return false
  }

  /**
   * Evicts and frees the oldest image from memory.
   */
  private evictOldest(): void {
    const firstKey = this.activeUrls.keys().next().value
    if (firstKey) {
      this.revokeUrl(firstKey)
    }
  }

  /**
   * Releases all active radiology URLs (e.g., when closing chart or switching patient).
   */
  releaseAll(): number {
    const count = this.activeUrls.size
    for (const url of Array.from(this.activeUrls.keys())) {
      this.revokeUrl(url)
    }
    return count
  }

  /**
   * Returns current memory metrics.
   */
  getMetrics() {
    return {
      activeCount: this.activeUrls.size,
      maxAllowed: this.maxConcurrentUrls,
      revokedTotal: this.revokedCount,
    }
  }
}

export const radiologyMemoryManager = new RadiologyMemoryManager(10)
