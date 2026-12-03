// Engine projection (prototype-scenario.test.ts): end-of-day cash at plan, days 3..21.
const cash = {3:1424000,4:1385667,5:1227334,6:1189001,7:1150668,8:1047335,9:1009002,10:945669,11:907336,12:809003,13:770670,14:732337,15:554004,16:515671,17:477338,18:439005,19:400672,20:162339,21:124006};
// atPlan 124_000 vs atCurrentPace −100_994 → 12_500/day faster from tomorrow.
const pace = d => cash[d] - 12500 * (d - 3);
const W = 350, top = 10, bottom = 112, vmin = -150000, vmax = 1500000;
const x = d => +(((d - 3) / 18) * W).toFixed(1);
const y = v => +(bottom - ((v - vmin) / (vmax - vmin)) * (bottom - top)).toFixed(1);
const days = Object.keys(cash).map(Number);
const y0 = y(0);
const line = days.map((d, i) => (i ? 'L' : 'M') + x(d) + ' ' + y(cash[d])).join(' ');
const area = line + ` L${W} ${y0} L0 ${y0} Z`;
const paceLine = days.map((d, i) => (i ? 'L' : 'M') + x(d) + ' ' + y(pace(d))).join(' ');
console.log('pace21', pace(21));
console.log('y0', y0);
console.log('LINE', line);
console.log('AREA', area);
console.log('PACE', paceLine);
