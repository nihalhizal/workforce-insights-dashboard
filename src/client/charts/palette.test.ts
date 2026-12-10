import { describe, expect, it } from 'vitest';
import { niceTicks, SEQUENTIAL, sequentialStep } from './palette.ts';

describe('niceTicks', () => {
  it('steps by 1, 2 or 5 times a power of ten and covers the maximum', () => {
    expect(niceTicks(2000)).toEqual([0, 500, 1000, 1500, 2000]);
    expect(niceTicks(160)).toEqual([0, 50, 100, 150, 200]);
    expect(niceTicks(7)).toEqual([0, 2, 4, 6, 8]);
  });

  it('never uses fractional steps for small counts', () => {
    expect(niceTicks(1)).toEqual([0, 1]);
    expect(niceTicks(0)).toEqual([0, 1]);
  });
});

describe('sequentialStep', () => {
  it('maps the range onto the ramp, lightest to darkest', () => {
    expect(sequentialStep(1, 1, 5)).toBe(0);
    expect(sequentialStep(5, 1, 5)).toBe(SEQUENTIAL.length - 1);
    expect(sequentialStep(3, 1, 5)).toBe(3);
  });

  it('uses the middle step when every value is equal', () => {
    expect(sequentialStep(2, 2, 2)).toBe(3);
  });
});
