import test from 'node:test';
import assert from 'node:assert/strict';
import { parseEntries, parseSms, guessCategory } from '../www/js/parser.js';

const today = new Date(2026, 11, 25); // Friday
const p = (s, o) => parseEntries(s, { today, ...o });
const brief = (s) => p(s).map((x) => `${x.amount} ${x.title} [${x.category}]`).join(' | ');
const cases = {
  '200 ka petrol aur 50 ki chai': '200 Petrol [transport] | 50 Chai [food]',
  'petrol 200 chai 50 samosa 30': '200 Petrol [transport] | 50 Chai [food] | 30 Samosa [food]',
  '200 petrol 50 chai': '200 Petrol [transport] | 50 Chai [food]',
  'maine aaj do sau rupaye ka petrol dalwaya': '200 Petrol Dalwaya [transport]',
  'दो सौ रुपये का पेट्रोल और पचास रुपये की चाय': '200 पेट्रोल [transport] | 50 चाय [food]',
  '₹1,500 grocery, 299 netflix': '1500 Grocery [groceries] | 299 Netflix [entertainment]',
  'spent 500 on groceries and 200 for petrol': '500 Groceries [groceries] | 200 Petrol [transport]',
  'bread and butter 80': '80 Bread And Butter [groceries]',
  '200 ki sabzi aur doodh, 50 ki chai': '200 Sabzi Aur Doodh [groceries] | 50 Chai [food]',
  '2 coffee 240': '240 2 Coffee [food]',
  '2 coffee 240 3 samosa 45': '240 2 Coffee [food] | 45 3 Samosa [food]',
  '2 kg aloo 60 rupaye': '60 2 Kg Aloo [groceries]',
  'teen samose 45 rupaye ke': '45 3 Samose [food]',
  'dhai sau ka recharge': '250 Recharge [bills]',
  'dedh lakh ka laptop': '150000 Laptop [shopping]',
  'saade teen hazaar kapde': '3500 Kapde [shopping]',
  'sava sau ki dawai': '125 Dawai [health]',
  'two hundred and fifty rupees pizza': '250 Pizza [food]',
  'one thousand two hundred rent': '1200 Rent [rent]',
  'do hazaar teen sau pachas shopping': '2350 Shopping [shopping]',
  '5k rent and 1.5k electricity bill': '5000 Rent [rent] | 1500 Electricity Bill [bills]',
  '2 hazar 500 ki shopping': '2500 Shopping [shopping]',
  '१५० की सब्ज़ी': '150 सब्जी [groceries]',
  'ढाई सौ की दवाई': '250 दवाई [health]',
  'bijli ka bill 1200': '1200 Bijli Bill [bills]',
  'mobile recharge 299': '299 Mobile Recharge [bills]',
  'auto 40. lunch 120.': '40 Auto [transport] | 120 Lunch [food]',
  'milk 27.50': '27.5 Milk [groceries]',
  'mystery thing 77': '77 Mystery Thing [null]',
  '500': '500  [null]',
};
for (const [input, want] of Object.entries(cases)) test(input, () => assert.equal(brief(input), want));

test('nothing without an amount', () => { assert.deepEqual(p('chai pi'), []); assert.deepEqual(p('  '), []); });
test('dates', () => {
  const d = (s) => p(s).map((x) => x.date.slice(5)).join();
  assert.equal(d('chai 20'), '12-25');
  assert.equal(d('kal 200 petrol aur 50 chai'), '12-24,12-24');
  assert.equal(d('aaj 200 petrol aur kal 500 grocery'), '12-25,12-24');
  assert.equal(d('parso 300 dinner'), '12-23');
  assert.equal(d('3 din pehle 300 dinner'), '12-22');
  assert.equal(d('5 december ko 900 ki shopping'), '12-05');
  assert.equal(d('monday ko 80 auto'), '12-21');
  assert.equal(d('10 tarikh ko 700 recharge'), '12-10');
  assert.equal(p('10 tarikh ko 700 recharge')[0].amount, 700);
  assert.equal(d('28 tarikh ko 700 recharge'), '11-28');
});
test('payment mode', () => {
  const a = p('gpay se 200 petrol')[0];
  assert.deepEqual([a.mode, a.title, a.amount], ['upi', 'Petrol', 200]);
  assert.equal(p('500 shoes by credit card')[0].mode, 'card');
  assert.deepEqual(p('200 petrol cash, 300 pizza upi').map((x) => x.mode), ['cash', 'upi']);
});
test('income', () => {
  const a = p('salary 50000 mili')[0];
  assert.deepEqual([a.kind, a.category, a.title], ['income', 'salary', 'Salary']);
  assert.equal(p('received 2000 from client')[0].kind, 'income');
});
test('udhaar', () => {
  const f = (s) => { const x = p(s)[0]; return `${x.kind} ${x.person} ${x.amount}`; };
  assert.equal(f('rahul ko 500 udhaar diya'), 'lend Rahul 500');
  assert.equal(f('priya se 300 udhar liya'), 'borrow Priya 300');
  assert.equal(f('lent 500 to rahul'), 'lend Rahul 500');
  assert.equal(f('borrowed 900 from amit'), 'borrow Amit 900');
});
test('learned categories win', () => {
  assert.equal(guessCategory('sharma ji', 'expense', { 'sharma ji': { cat: 'groceries', kind: 'expense' } }), 'groceries');
});
test('sms', () => {
  const s = (x) => { const [r] = parseEntries(x, { today }); return `${r.kind} ${r.amount} ${r.title} ${r.date} ${r.mode} ${r.category}`; };
  assert.equal(s('Rs.250.00 debited from A/c XX1234 on 05-12-26 to VPA swiggy@icici UPI Ref 1234. Avl Bal Rs.10,000.00'), 'expense 250 Swiggy 2026-12-05 upi food');
  assert.equal(s('INR 1,299.00 spent on HDFC Bank Card xx9876 at AMAZON on 12-12-26. Avl Lmt: INR 50,000'), 'expense 1299 Amazon 2026-12-12 card shopping');
  assert.equal(s('Dear Customer, Acct XX111 is credited with Rs 45000.00 on 01-Dec-26 from ACME CORP. UPI:99'), 'income 45000 Acme Corp 2026-12-01 upi null');
  assert.deepEqual(parseSms('123456 is OTP for txn of Rs 500 on card xx12'), []);
  assert.equal(parseSms('Rs 10 debited from a/c x1 to ram on 01-12-26\nRs 20 debited from a/c x1 to shyam on 02-12-26', { today }).length, 2);
});
