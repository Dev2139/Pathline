import { describe, expect, it } from 'vitest';
import {
  assessFeverSymptoms,
  assessPollutionExposure,
  assessVitaminDRiskFactors,
  calculateBmi,
  calculateHeartAge,
  calculateIdrsScore,
  convertTemp,
  interpretLabValue,
} from './healthCalculators';

describe('healthCalculators engine', () => {
  it('calculates adult BMI accurately with both WHO and Indian classifications', () => {
    const res = calculateBmi({ weightKg: 70, heightCm: 170, age: 30 });
    expect(res.error).toBeUndefined();
    expect(res.result?.bmi).toBe(24.2);
    expect(res.result?.whoCategory).toBe('Normal Weight');
    expect(res.result?.indianCategory).toBe('Overweight');
  });

  it('rejects BMI classification for minors and pregnancy', () => {
    expect(calculateBmi({ weightKg: 45, heightCm: 155, age: 15 }).error).toBeTruthy();
    expect(calculateBmi({ weightKg: 65, heightCm: 165, age: 28, isPregnant: true }).error).toBeTruthy();
  });

  it('estimates Heart Age within supported age bounds', () => {
    expect(
      calculateHeartAge({
        age: 25,
        sex: 'male',
        systolicBp: 120,
        bpTreated: false,
        totalCholesterol: 180,
        hdl: 55,
        smoker: false,
        diabetic: false,
      }).error,
    ).toBeTruthy();

    const high = calculateHeartAge({
      age: 50,
      sex: 'male',
      systolicBp: 155,
      bpTreated: true,
      totalCholesterol: 250,
      hdl: 35,
      smoker: true,
      diabetic: true,
    });
    expect(high.result?.estimatedHeartAge).toBeGreaterThan(50);
    expect(high.result?.tone).toBe('red');
  });

  it('prioritizes custom lab reference interval over defaults', () => {
    const res = interpretLabValue({ testId: 'hba1c', value: 5.5, customMin: 4.0, customMax: 5.4 });
    expect(res?.status).toBe('Above Reference Range');
    expect(res?.sourceLabel).toContain('lab report');
  });

  it('classifies CPCB NAQI categories properly', () => {
    expect(assessPollutionExposure(45, false)?.category).toBe('Good');
    expect(assessPollutionExposure(250, false)?.category).toBe('Poor');
    expect(assessPollutionExposure(420, true)?.category).toBe('Severe');
  });

  it('calculates exact Indian Diabetes Risk Score (IDRS)', () => {
    expect(calculateIdrsScore({ agePoints: 0, waistPoints: 0, activityPoints: 0, familyHistoryPoints: 0 }).category).toBe('Low Risk');
    expect(calculateIdrsScore({ agePoints: 20, waistPoints: 10, activityPoints: 20, familyHistoryPoints: 0 }).score).toBe(50);
    expect(calculateIdrsScore({ agePoints: 30, waistPoints: 20, activityPoints: 20, familyHistoryPoints: 10 }).category).toBe('High Risk');
  });

  it('returns educational Vitamin D risk summary without invented ng/mL', () => {
    const res = assessVitaminDRiskFactors(['Indoor work', 'Low sun']);
    expect(res.count).toBe(2);
    expect(res.summary).not.toMatch(/ng\/mL/);
  });

  it('converts temperature and prioritizes urgent fever red flags', () => {
    expect(convertTemp(37, 'C').tempF).toBe(98.6);
    const urgent = assessFeverSymptoms({
      ageGroup: 'infant_u3m',
      tempValue: 101.2,
      unit: 'F',
      durationDays: 1,
      redFlags: [],
    });
    expect(urgent.urgent).toBe(true);
    expect(urgent.headline).toContain('Immediate Medical Attention');
  });
});
