import { hashPassword, verifyPassword } from './password.js';

describe('password', () => {
  it('accepts the right password and refuses a wrong one', async () => {
    const stored = await hashPassword('correct horse');
    expect(await verifyPassword('correct horse', stored)).toBe(true);
    expect(await verifyPassword('correct horsf', stored)).toBe(false);
  });

  it('never gives the same text twice for one password', async () => {
    expect(await hashPassword('same')).not.toBe(await hashPassword('same'));
  });

  it('refuses a damaged stored value', async () => {
    expect(await verifyPassword('x', 'nonsense')).toBe(false);
  });
});
