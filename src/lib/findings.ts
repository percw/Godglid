import { compareEntries, type LocalText, type ReferenceTest } from './comparability';
import { OPEN_TESTS } from './openTests';

export interface Finding {
  /** The test it comes from, so people can check it. */
  testId: string;
  title: LocalText;
  text: LocalText;
  /** What the finding rests on, and what weakens it. */
  basis: LocalText;
}

const find = (id: string): ReferenceTest => OPEN_TESTS.find((t) => t.id === id)!;
const valueOf = (testId: string, name: string): number =>
  find(testId).entries.find((e) => (typeof e.name === 'string' ? e.name : e.name.no) === name)!.value;
const more = (testId: string, name: string, than: string) =>
  Math.round((valueOf(testId, name) / valueOf(testId, than) - 1) * 100);

/** What the open tests show. The numbers are calculated from the tables, never typed in. */
export function buildFindings(): Finding[] {
  const dry = more('silicone-dry-10', 'Ubehandlet såle', 'Swix HS-glider');
  const wet = more('silicone-wet-5', 'Ubehandlet såle', 'Swix HS-glider');
  const oilDry = more('silicone-dry-10', 'Silikonolje 50 cSt', 'Ubehandlet såle');
  const oilWet = -more('silicone-wet-5', 'Silikonolje 50 cSt', 'Ubehandlet såle');
  const slowest = compareEntries(find('oberhof-2021')).at(-1)!.distance!;
  const metres = (cm: number, comma: string) => (cm / 100).toFixed(1).replace('.', comma);
  const thick = ((valueOf('grip-wax-glide-2025', 'Tykt lag festevoks') / valueOf('grip-wax-glide-2025', 'Uten festevoks') - 1) * 100).toFixed(1);
  const oneSki: LocalText = {
    no: '9 kjøringer i laboratorium, men bare én ski per behandling.',
    en: '9 runs in a laboratory, but only one ski per treatment.',
  };

  return [
    {
      testId: 'silicone-wet-5',
      title: { no: 'Det som bremset på tørr snø, hjalp på våt', en: 'What slowed skis on dry snow helped on wet' },
      text: {
        no: `Silikonolje (50 cSt) ga ${oilDry} % mer friksjon enn ubehandlet såle på tørr snø i −10 °C, men ${oilWet} % mindre på våt snø. En test gjelder føret den ble gjort på.`,
        en: `Silicone oil (50 cSt) gave ${oilDry}% more friction than an untreated base on dry snow at −10 °C, but ${oilWet}% less on wet snow. A test holds for the conditions it was done in.`,
      },
      basis: oneSki,
    },
    {
      testId: 'silicone-dry-10',
      title: { no: 'Glideren betydde mest på våt snø', en: 'Glide wax mattered most on wet snow' },
      text: {
        no: `Uten glider var friksjonen ${wet} % høyere på våt snø, mot ${dry} % på tørr snø i −10 °C.`,
        en: `Without glide wax, friction was ${wet}% higher on wet snow, against ${dry}% on dry snow at −10 °C.`,
      },
      basis: oneSki,
    },
    {
      testId: 'oberhof-2021',
      title: { no: 'Fin struktur tapte på grovkornet snø', en: 'Fine structure lost on coarse-grained snow' },
      text: {
        no: `I −2 °C var den ${metres(slowest.low, ',')} til ${metres(slowest.high, ',')} meter bak den beste etter 40 meter, anslått fra tiden. De fire andre var for jevne til å skille.`,
        en: `At −2 °C it was ${metres(slowest.low, '.')} to ${metres(slowest.high, '.')} metres behind the best after 40 metres, estimated from the time. The other four were too close to call.`,
      },
      basis: { no: '3 kjøringer per struktur, én løper, ett føre.', en: '3 runs per structure, one skier, one condition.' },
    },
    {
      testId: 'grip-wax-glide-2025',
      title: { no: 'Tykt lag festevoks kostet litt glid', en: 'Thick grip wax cost a little glide' },
      text: {
        no: `Friksjonen økte med ${thick.replace('.', ',')} % i hockeystilling.`,
        en: `Friction rose by ${thick}% in a tuck.`,
      },
      basis: {
        no: 'Beregnet av forskerne fra målinger innendørs. Usikkerheten er ikke oppgitt i tabellen.',
        en: 'Calculated by the researchers from indoor measurements. The table gives no uncertainty.',
      },
    },
  ];
}
