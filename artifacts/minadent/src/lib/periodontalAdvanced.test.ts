import { describe, it, expect } from 'vitest'
import {
  evaluatePalatalDonorSite,
  calculateRootCoverageEstheticScore,
} from './periodontalPlasticSurgeryEngine'

describe('Periodontal Plastic Surgery — Palatal Donor Site & Root Coverage Esthetic Score (RES)', () => {
  describe('evaluatePalatalDonorSite', () => {
    it('evaluates SHALLOW palatal vault with heightened Greater Palatine Artery (GPA) warning', () => {
      const report = evaluatePalatalDonorSite('SHALLOW', 12)

      expect(report.vaultShape).toBe('SHALLOW')
      expect(report.gpaDistanceToCejMm).toBe(7.0)
      expect(report.safeHarvestHeightMm).toBe(4.0)
      expect(report.arterySafetyAlertFa).toContain('هشدار شریان پالاتین بزرگ (GPA)')
      expect(report.arterySafetyAlertFa).toContain('۷ میلی‌متر')
    })

    it('evaluates AVERAGE palatal vault anatomy with standard 12mm clearance', () => {
      const report = evaluatePalatalDonorSite('AVERAGE', 10)

      expect(report.vaultShape).toBe('AVERAGE')
      expect(report.gpaDistanceToCejMm).toBe(12.0)
      expect(report.safeHarvestHeightMm).toBe(8.0)
      expect(report.recommendedTechniqueFa).toContain('تکنیک پاکت')
    })

    it('evaluates HIGH / DEEP U-shaped palatal vault with maximum safety margin', () => {
      const report = evaluatePalatalDonorSite('HIGH', 20)

      expect(report.vaultShape).toBe('HIGH')
      expect(report.gpaDistanceToCejMm).toBe(17.0)
      expect(report.safeHarvestHeightMm).toBe(11.0)
      expect(report.arterySafetyAlertFa).toContain('کام عمیق U شکل (ایده‌آل)')
      expect(report.recommendedTechniqueFa).toContain('Hürzeler Single Incision')
    })
  })

  describe('calculateRootCoverageEstheticScore (Cairo et al. RES 0-10)', () => {
    it('calculates perfect 10/10 score for complete coverage and harmonious tissue', () => {
      const res = calculateRootCoverageEstheticScore({
        isCompleteRootCoverageAchieved: true, // 6 pts
        isMarginalContourHarmonious: true, // 1 pt
        isSoftTissueTextureNatural: true, // 1 pt
        isMucogingivalJunctionAligned: true, // 1 pt
        isGingivalColorMatching: true, // 1 pt
      })

      expect(res.totalScore).toBe(10)
      expect(res.estheticOutcomeCategoryFa).toBe('عالی (ایده‌آل)')
      expect(res.detailedBreakdownFa).toContain('۱۰ از ۱۰ امتیاز')
    })

    it('calculates partial coverage (3 pts) with minor imperfections resulting in moderate outcome', () => {
      const res = calculateRootCoverageEstheticScore({
        isCompleteRootCoverageAchieved: false, // 3 pts
        isMarginalContourHarmonious: true, // 1 pt
        isSoftTissueTextureNatural: false, // 0 pt
        isMucogingivalJunctionAligned: true, // 1 pt
        isGingivalColorMatching: true, // 1 pt
      })

      // 3 + 1 + 0 + 1 + 1 = 6 pts
      expect(res.totalScore).toBe(6)
      expect(res.estheticOutcomeCategoryFa).toBe('متوسط')
      expect(res.detailedBreakdownFa).toContain('۶ از ۱۰ امتیاز')
    })

    it('identifies poor esthetic outcome (score < 5)', () => {
      const res = calculateRootCoverageEstheticScore({
        isCompleteRootCoverageAchieved: false, // 3 pts
        isMarginalContourHarmonious: false, // 0 pt
        isSoftTissueTextureNatural: false, // 0 pt
        isMucogingivalJunctionAligned: false, // 0 pt
        isGingivalColorMatching: true, // 1 pt
      })

      // 3 + 1 = 4 pts
      expect(res.totalScore).toBe(4)
      expect(res.estheticOutcomeCategoryFa).toBe('ضعیف')
    })
  })
})
