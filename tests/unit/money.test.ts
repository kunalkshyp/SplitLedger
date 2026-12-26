import { formatINR, paiseToInputString, parseINRToPaise } from '@/utils/money';

describe('money utilities', () => {
  it('formats positive, negative, and zero paise in INR', () => {
    expect(formatINR(120050)).toBe('₹1,200.50');
    expect(formatINR(-20000)).toBe('-₹200.00');
    expect(formatINR(0)).toBe('₹0.00');
    expect(formatINR(50000, { showSign: true, omitZeroDecimals: true })).toBe('+₹500');
  });

  it('parses INR user input strings into integer paise without floating point drift', () => {
    expect(parseINRToPaise('100.50')).toBe(10050);
    expect(parseINRToPaise('₹1,200.5')).toBe(120050);
    expect(parseINRToPaise('19.99')).toBe(1999);
    expect(parseINRToPaise('0.01')).toBe(1);
    expect(parseINRToPaise('-10')).toBeNull();
    expect(parseINRToPaise('10.123')).toBeNull();
    expect(parseINRToPaise('abc')).toBeNull();
  });

  it('converts paise to input string', () => {
    expect(paiseToInputString(10050)).toBe('100.50');
    expect(paiseToInputString(10000)).toBe('100');
    expect(paiseToInputString(105)).toBe('1.05');
  });
});
