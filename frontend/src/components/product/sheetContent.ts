/** Sample results and answers for the store's own Excel sheets, taken from each product's description. */

export type SheetSample = {
  /** Sheet tab name, e.g. "RCC Beam". */
  tab: string;
  intro: string;
  totalLabel: string;
  total: string;
  columns: string[];
  rows: string[][];
  /** Closing rows: label and value. The last one is highlighted. */
  sums: [string, string][];
};

export type SheetContent = {
  lead: string;
  youGet: string;
  youCanEdit: string;
  samples: SheetSample[];
  steps: [string, string][];
  faqs: [string, string][];
};

const MATERIAL_LABOUR = ['Material', '₹', 'Labour', '₹'];
const BAR_COLUMNS = ['Bar', 'Dia.', 'Bars', 'Cut length', 'Weight'];

const STEEL_FAQS: [string, string][] = [
  ['Does it design the reinforcement?', 'No. It counts steel from the sizes and spacing you enter. Take those from your approved drawing.'],
  ['Can I use the total on site?', 'Use it as an estimate. Check laps, anchorage and bends against your drawings and code first.'],
];

const RATE_FAQS: [string, string][] = [
  ['Is contractor profit included?', 'Yes. The sample uses 10%. Check it against your project.'],
  ['Can I use the total as my final cost?', 'Use it as an estimate. Real cost depends on your specification and market prices.'],
];

export const SHEET_CONTENT: Record<string, SheetContent> = {
  'rcc-rate-analysis-excel-sheet-beam-slab-quantity-calculator': {
    lead: 'Enter your sizes and local rates. The sheet works out materials, labour and total cost for RCC beams and slabs.',
    youGet: 'Excel workbook with beam and slab sheets',
    youCanEdit: 'Mix ratio, sizes, material and labour rates',
    samples: [
      {
        tab: 'RCC Beam',
        intro: 'This is the sample RCC beam from the workbook. Put in your own rates and the amounts update.',
        totalLabel: 'Sample beam, grand total',
        total: '₹19,462',
        columns: MATERIAL_LABOUR,
        rows: [
          ['Cement', '2,450', 'Mason', '120'],
          ['Sand', '621', 'Labour', '1,190'],
          ['Aggregate', '1,554', 'Water carrier', '680'],
          ['Steel', '6,594', 'Bar bender', '1,360'],
          ['Shuttering', '0', 'Mixer operator', '680'],
          ['Binding wire', '24', 'Vibrator operator', '680'],
        ],
        sums: [
          ['Total cost', '15,953'],
          ['Extra charges and contractor profit, 22%', '3,509'],
          ['Grand total', '19,462'],
        ],
      },
      {
        tab: 'RCC Slab',
        intro: 'This is the sample RCC slab from the workbook. Put in your own rates and the amounts update.',
        totalLabel: 'Sample slab, grand total',
        total: '₹15,426',
        columns: MATERIAL_LABOUR,
        rows: [
          ['Cement', '2,450', 'Mason', '120'],
          ['Sand', '621', 'Labour', '1,190'],
          ['Aggregate', '1,554', 'Water carrier', '680'],
          ['Steel', '3,297', 'Bar bender', '1,360'],
          ['Shuttering', '0', 'Mixer operator', '680'],
          ['Binding wire', '12', 'Vibrator operator', '680'],
        ],
        sums: [
          ['Total cost', '12,644'],
          ['Extra charges and contractor profit, 22%', '2,782'],
          ['Grand total', '15,426'],
        ],
      },
    ],
    steps: [
      ['Open the beam or slab sheet', 'Both are in the same workbook.'],
      ['Type your sizes, mix ratio and local rates', 'The cells you can change are highlighted.'],
      ['Read the total cost', 'Water, mixer, transport, contingency and contractor profit are added for you.'],
    ],
    faqs: [
      ['Can I change the rates?', 'Yes. Edit the highlighted cells to match your local market.'],
      ['Does it calculate steel?', 'Yes, from the concrete volume and the steel percentage in the sheet.'],
      ...RATE_FAQS,
    ],
  },
  'rate-analysis-excel-sheet-material-quantity-calculator': {
    lead: 'Enter the PCC volume, mix ratio and local rates. The sheet works out cement, sand, stone, labour and total cost.',
    youGet: 'Excel sheet for PCC rate analysis',
    youCanEdit: 'Volume, mix ratio, material and labour rates',
    samples: [
      {
        tab: 'PCC rates',
        intro: 'This is the sample from the sheet, for 10 m³ of PCC in a 1:3:6 mix. Put in your own rates and the amounts update.',
        totalLabel: 'Sample 10 m³ of PCC, grand total',
        total: '₹73,897',
        columns: ['Item', 'Quantity', '₹'],
        rows: [
          ['Cement', '45 bags', '15,750'],
          ['Sand', '163.13 CFT', '6,525'],
          ['Stone ballast 40 mm', '326.26 CFT', '26,101'],
          ['Mason', '1.7 days', '595'],
          ['Helper', '31.3 days', '9,390'],
          ['Female helper', '31.3 days', '7,825'],
        ],
        sums: [
          ['Material and labour', '66,186'],
          ['Equipment 1.5%', '993'],
          ['Contractor profit 10%', '6,718'],
          ['Grand total', '73,897'],
        ],
      },
    ],
    steps: [
      ['Enter the PCC volume in cubic metres', 'The sample uses 10 m³.'],
      ['Type your mix ratio and local rates', 'The cells you can change are highlighted.'],
      ['Read quantities and total cost', 'Equipment charge and contractor profit are added for you.'],
    ],
    faqs: [
      ['Can I change the rates?', 'Yes. Edit the highlighted cells to match your local market.'],
      ['Is this for RCC work?', 'No, this sheet is for plain cement concrete (PCC). For beams and slabs, choose the RCC Rate Analysis sheet.'],
      ...RATE_FAQS,
    ],
  },
  'one-way-slab-steel-quantity-calculation-excel-sheet-bbs': {
    lead: 'Enter slab size, bar diameter and spacing. The sheet counts the bars, cutting lengths and steel weight for a one-way slab.',
    youGet: 'Excel sheet for main, distribution and top bars',
    youCanEdit: 'Slab size, cover, bar diameter and spacing',
    samples: [
      {
        tab: 'One-way slab',
        intro: 'This is the sample from the sheet: a 6000 × 2000 mm slab, 150 mm thick. Put in your own sizes and the quantities update.',
        totalLabel: 'Sample slab, total steel',
        total: '168.47 kg',
        columns: BAR_COLUMNS,
        rows: [
          ['Main bar', '12 mm', '41', '2.97 m', '108.21 kg'],
          ['Distribution bar', '8 mm', '14', '6.64 m', '36.68 kg'],
          ['Top bar', '8 mm', '9', '6.64 m', '23.58 kg'],
        ],
        sums: [['Total steel', '168.47 kg']],
      },
    ],
    steps: [
      ['Enter the slab length, width and thickness', 'Clear cover is a separate cell.'],
      ['Type bar diameter and spacing', 'The cells you can change are highlighted.'],
      ['Read the bar count and steel weight', 'Main, distribution and top bars are listed separately.'],
    ],
    faqs: [
      ['Does it include top bars?', 'Yes. Top bars at L/4 have their own calculation.'],
      ['Can I change the bar spacing?', 'Yes. Slab size, thickness, cover, diameter and spacing are all editable.'],
      ...STEEL_FAQS,
    ],
  },
  'two-way-slab-steel-quantity-calculation-excel-sheet-bbs': {
    lead: 'Enter slab size, bar diameter and spacing. The sheet counts the bars, cutting lengths and steel weight for a two-way slab.',
    youGet: 'Excel sheet for main, distribution and top bars',
    youCanEdit: 'Slab size, cover, bar diameter and spacing',
    samples: [
      {
        tab: 'Two-way slab',
        intro: 'This is the sample from the sheet, for a slab 150 mm thick. Put in your own sizes and the quantities update.',
        totalLabel: 'Sample slab, total steel',
        total: '240.37 kg',
        columns: BAR_COLUMNS,
        rows: [
          ['Main bar', '12 mm', '28', '4.47 m', '111.19 kg'],
          ['Distribution bar', '8 mm', '24', '4.66 m', '44.15 kg'],
          ['Top bar along X', '8 mm', '14', '4.64 m', '25.63 kg'],
          ['Top bar along Y', '12 mm', '15', '4.46 m', '59.39 kg'],
        ],
        sums: [['Total steel', '240.37 kg']],
      },
    ],
    steps: [
      ['Enter the slab length, width and thickness', 'Clear cover is a separate cell.'],
      ['Type bar diameter and spacing', 'The cells you can change are highlighted.'],
      ['Read the bar count and steel weight', 'Top bars along X and Y are listed separately.'],
    ],
    faqs: [
      ['Does it include top bars?', 'Yes, with separate calculations along X and Y.'],
      ['Can I change the bar spacing?', 'Yes. Slab size, thickness, cover, diameter and spacing are all editable.'],
      ...STEEL_FAQS,
    ],
  },
  'steel-quantity-calculation-of-column-excel-sheet': {
    lead: 'Enter column size, height and bar details. The sheet works out long bars, ties, cutting lengths and steel weight.',
    youGet: 'Excel sheet for long bars and ties',
    youCanEdit: 'Column size, height, cover, bars and tie spacing',
    samples: [
      {
        tab: 'Column',
        intro: 'This is the sample from the sheet: a 300 × 300 mm column, 4000 mm high. Put in your own sizes and the quantities update.',
        totalLabel: 'Sample column, total steel',
        total: '45.62 kg',
        columns: BAR_COLUMNS,
        rows: [
          ['Longitudinal bar', '16 mm', '4', '4.88 m', '30.79 kg'],
          ['Lateral tie', '8 mm', '27', '1.39 m', '14.83 kg'],
        ],
        sums: [['Total steel', '45.62 kg']],
      },
    ],
    steps: [
      ['Enter the column size and height', 'Column, beam and footing cover are separate cells.'],
      ['Type bar diameter, bar count and tie spacing', 'The cells you can change are highlighted.'],
      ['Read the bar lengths and steel weight', 'Long bars and ties are listed separately.'],
    ],
    faqs: [
      ['Does it count the ties?', 'Yes, from the bar length, development length and tie spacing.'],
      ['Can I change the column size?', 'Yes. Length, width, height, cover, diameter and spacing are all editable.'],
      ...STEEL_FAQS,
    ],
  },
  'footing-steel-quantity-calculation-excel-sheet': {
    lead: 'Enter footing size, cover and bar spacing. The sheet works out bar count, cutting lengths and steel weight.',
    youGet: 'Excel sheet for isolated footing steel',
    youCanEdit: 'Footing size, cover, bar diameter and spacing',
    samples: [
      {
        tab: 'Footing',
        intro: 'This is the sample from the sheet: a 2000 × 1800 mm footing, 300 mm thick. Put in your own sizes and the quantities update.',
        totalLabel: 'Sample footing, total steel',
        total: '44.35 kg',
        columns: BAR_COLUMNS,
        rows: [
          ['Along X', '12 mm', '12', '2.10 m', '22.39 kg'],
          ['Along Y', '12 mm', '13', '1.90 m', '21.95 kg'],
        ],
        sums: [['Total steel', '44.35 kg']],
      },
    ],
    steps: [
      ['Enter the footing length, width and thickness', 'Clear cover is a separate cell.'],
      ['Type bar diameter and spacing for X and Y', 'The cells you can change are highlighted.'],
      ['Read the bar count and steel weight', 'Both directions are listed separately.'],
    ],
    faqs: [
      ['Which footings is it for?', 'Isolated footings with bars along X and Y.'],
      ['Can I change the bar spacing?', 'Yes. Diameter and spacing are set separately for X and Y.'],
      ...STEEL_FAQS,
    ],
  },
};
