import 'fake-indexeddb/auto'
import { parseCsv, toCsv } from '../src/lib/csv'
import { analyze, guessMapping, phoneKey } from '../src/lib/importLeads'

let bad = 0
const ok = (n: string, c: boolean) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) bad++ }

// Reading
const r = parseCsv('\uFEFFName,Phone,Notes\r\n"Ahmed, Traders",0300 1234567,"He said ""call later"""\r\nSecond,0311 7654321,\r\n\r\n')
ok('reads quoted commas, quotes and a BOM', r.length === 3 && r[1][0] === 'Ahmed, Traders' && r[1][2] === 'He said "call later"')
ok('ignores blank lines', r.length === 3)
ok('detects semicolons', parseCsv('a;b\n1;2')[1][1] === '2')
ok('keeps new lines inside quotes', parseCsv('a,b\n"line1\nline2",x')[1][0] === 'line1\nline2')

// Writing
const out = toCsv([['a', 'b,c', 'say "hi"'], ['=1+1', '+923001234567', '-5 degrees']])
ok('writes quotes correctly', out.includes('"b,c"') && out.includes('"say ""hi"""'))
ok('formula text is made safe', out.includes("'=1+1") && out.includes("'-5 degrees"))
ok('phone numbers with + are left alone', out.includes(',+923001234567,'))
ok('round trip keeps the data', parseCsv(out.replace(/^\uFEFF/, ''))[0][1] === 'b,c')

// Mapping and de-duplication
const headers = ['Company', 'Mobile', 'Owner', 'City', 'Website']
const m = guessMapping(headers)
ok('guesses business, phone, owner, city, website', m.businessName === 0 && m.businessPhone === 1 && m.customerName === 2 && m.city === 3 && m.websiteUrl === 4)
const m2 = guessMapping(['Name', 'Phone'])
ok('"Name" alone becomes the business name', m2.businessName === 0 && m2.customerName === -1 && m2.businessPhone === 1)
ok('0300..., +92 300... and 92300... are the same number', phoneKey('0300 1234567') === phoneKey('+92 300 1234567') && phoneKey('0300-1234567') === phoneKey('923001234567'))
const rows = [
  ['A Shop', '0300 1111111', 'Ali', 'Lahore', 'a.com'],
  ['B Shop', '+92 300 1111111', 'Bilal', '', ''],
  ['C Shop', '0311 2222222', '', '', ''],
  ['', '0322 3333333', '', '', ''],
  ['E Shop', 'abc', '', '', ''],
  ['F Shop', '0333 4444444', '', '', ''],
]
const a = analyze(rows, m, new Set([phoneKey('0333 4444444')]))
ok('imports only valid new rows (A and C)', a.good.length === 2 && a.good[0].businessName === 'A Shop' && a.good[1].businessName === 'C Shop')
ok('counts the repeated and the existing number as duplicates', a.duplicates === 2)
ok('counts rows with no name or no usable phone', a.missing === 2)
console.log(bad ? bad + ' FAILED' : 'ALL PASSED')
process.exit(bad ? 1 : 0)
