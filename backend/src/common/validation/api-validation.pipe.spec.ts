import type { ValidationError } from '@nestjs/common';
import { toDetailItems } from './api-validation.pipe';

describe('toDetailItems', () => {
  it('flattens nested and array errors into FastAPI-style locations', () => {
    const errors: ValidationError[] = [
      { property: 'email', constraints: { isEmail: 'Invalid email address' }, children: [] },
      {
        property: 'skills',
        children: [
          {
            property: '0',
            children: [{ property: 'level', constraints: { max: 'level must not be greater than 5' }, children: [] }],
          },
        ],
      },
    ];
    expect(toDetailItems(errors, ['body'])).toEqual([
      { loc: ['body', 'email'], msg: 'Invalid email address' },
      { loc: ['body', 'skills', 0, 'level'], msg: 'level must not be greater than 5' },
    ]);
  });

  it('reports only the first failed constraint per field', () => {
    const errors: ValidationError[] = [
      { property: 'password', constraints: { isString: 'must be a string', minLength: 'too short' }, children: [] },
    ];
    expect(toDetailItems(errors, ['body'])).toEqual([{ loc: ['body', 'password'], msg: 'must be a string' }]);
  });
});
