// قانون‌های ایستای سیستم طراحی. نصب: npm i -D stylelint stylelint-use-logical stylelint-declaration-strict-value
module.exports = {
  plugins: ['stylelint-use-logical', 'stylelint-declaration-strict-value'],
  rules: {
    // فقط ویژگی‌های منطقی (RTL-safe): margin-inline-start به‌جای margin-right ...
    'csstools/use-logical': ['always', { severity: 'error' }],
    // رنگ فقط از توکن
    'scale-unlimited/declaration-strict-value': [['/color$/', 'fill', 'stroke', 'background', 'box-shadow'], { ignoreValues: ['transparent', 'currentColor', 'inherit', 'none', 'unset'], disableFix: true, message: 'رنگ و سایه فقط از توکن (var(--…)) مجاز است' }],
    // ممنوعیت‌های تایپوگرافی فارسی
    'declaration-property-value-disallowed-list': {
      'letter-spacing': ['/.*/'], 'font-style': ['italic', 'oblique'], 'text-transform': ['/.*/'], 'word-break': ['break-all'],
      '/^(margin|padding|inset|top|right|bottom|left)$/': ['/^-?\\d*\\.?\\d+px$/'],  // فاصله‌ها از توکن (rem/var)
      'font-size': ['/px$/']                                                            // فقط rem/var
    },
    'declaration-no-important': true, 'declaration-block-no-duplicate-properties': true, 'selector-max-id': 0,
    'unit-disallowed-list': [['vh'], { message: 'به‌جای vh از dvh/svh استفاده کنید (نوار آدرس موبایل)', ignoreProperties: [] }]
  }
};
