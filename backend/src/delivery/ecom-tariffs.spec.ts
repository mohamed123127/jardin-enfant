import { parseEcomTariffs } from './ecom-tariffs.js';

describe('E-com tariffs', () => {
  it('reads the home and stop desk price of each wilaya', () => {
    const body = {
      wilayas: [
        { wilaya: 16, domicile: 500, stopdesk: 350, annuler: 200 },
        { wilaya: '31', domicile: '700', stopdesk: '450' },
      ],
    };
    expect(parseEcomTariffs(body)).toEqual([
      { id: 16, homeFee: 500, deskFee: 350 },
      { id: 31, homeFee: 700, deskFee: 450 },
    ]);
  });

  it('gives 0 to a mode that has no price', () => {
    const body = { wilayas: [{ wilaya: 1, domicile: 900, stopdesk: null }, { wilaya: 2 }] };
    expect(parseEcomTariffs(body)).toEqual([
      { id: 1, homeFee: 900, deskFee: 0 },
      { id: 2, homeFee: 0, deskFee: 0 },
    ]);
  });

  it('keeps only the wilayas 1 to 58', () => {
    const body = { wilayas: [{ wilaya: 0 }, { wilaya: 58, domicile: 1 }, { wilaya: 59 }, { wilaya: 'x' }] };
    expect(parseEcomTariffs(body).map((t) => t.id)).toEqual([58]);
  });

  it('refuses a body without wilayas', () => {
    expect(() => parseEcomTariffs({})).toThrow();
  });
});
