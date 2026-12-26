import { useState } from 'react';
import { Link } from 'react-router-dom';
import { edit, useGet, useRows } from '@buildsphere/data';
import {
  Actions,
  Bar,
  Btn,
  Chip,
  csv,
  day,
  Figs,
  Head,
  Input,
  inr,
  KV,
  mayOpen,
  Pane,
  screenPath,
  short,
  sum,
  Table,
  toast,
  TODAY,
  useApp,
} from '@buildsphere/ui';

const Print = ({ name, rows }: { name: string; rows: (string | number)[][] }) => (
  <>
    <Btn icon="print" onClick={() => window.print()}>
      Print
    </Btn>
    <Btn icon="download" onClick={() => csv(name, ['Account', 'Amount'], rows)}>
      Export
    </Btn>
  </>
);
type Line = { code: string; name: string; group: string; balance: number };
/** The Indian financial year starts on 1 April. */
const yearStart = () => `${TODAY.slice(5) >= '04-01' ? TODAY.slice(0, 4) : +TODAY.slice(0, 4) - 1}-04-01`;
const Wait = ({ error }: { error?: string }) => <p className={error ? 'note' : 'muted'}>{error ?? 'Loading'}</p>;
function useRange() {
  const [from, setFrom] = useState(yearStart());
  const [to, setTo] = useState(TODAY);
  const good = from && to && from <= to;
  return {
    from,
    to,
    q: good ? `from=${from}&to=${to}` : undefined,
    pick: (
      <div className="row wrap">
        <Input label="From" type="date" value={from} onChange={setFrom} error={good ? undefined : 'Check the dates'} />
        <Input label="To" type="date" value={to} onChange={setTo} />
      </div>
    ),
  };
}
export function TrialBalance() {
  const [to, setTo] = useState(TODAY);
  const { data: d, error } = useGet<{
    rows: (Line & { debit: number; credit: number })[];
    debit: number;
    credit: number;
    balanced: boolean;
  }>(to ? `/reports/trial-balance?to=${to}` : undefined);
  return (
    <>
      <Head title="Trial balance" sub={`As of ${day(to)}`}>
        {d && (
          <Chip tone={d.balanced ? 'g' : 'x'}>{d.balanced ? 'Balanced' : `Difference ${inr(d.debit - d.credit)}`}</Chip>
        )}
        <Btn
          icon="download"
          disabled={!d}
          onClick={() =>
            csv(
              'Trial balance',
              ['Code', 'Account', 'Debit', 'Credit'],
              d!.rows.map((x) => [x.code, x.name, x.debit, x.credit]),
            )
          }
        >
          Export
        </Btn>
      </Head>
      <div style={{ maxWidth: 220 }}>
        <Input label="As of" type="date" value={to} onChange={setTo} />
      </div>
      {d ? (
        <Pane flush>
          <Table
            head={['Code', 'Account', 'Group', '>Debit', '>Credit']}
            rows={d.rows.map((x) => [
              x.code,
              x.name,
              x.group,
              x.debit ? inr(x.debit) : '',
              x.credit ? inr(x.credit) : '',
            ])}
            total={['', 'Total', '', inr(d.debit), inr(d.credit)]}
          />
        </Pane>
      ) : (
        <Wait error={error} />
      )}
    </>
  );
}
const total = (l: Line[]) => l.reduce((n, x) => n + x.balance, 0);
const Block = ({ title, list, sum: label }: { title: string; list: Line[]; sum: string }) =>
  list.length ? (
    <>
      <tr className="h">
        <td colSpan={2}>{title}</td>
      </tr>
      {list.map((x) => (
        <tr key={x.code}>
          <td className="i1">{x.name}</td>
          <td className="right nowrap">{inr(x.balance)}</td>
        </tr>
      ))}
      <tr className="total">
        <td>{label}</td>
        <td className="right nowrap">{inr(total(list))}</td>
      </tr>
    </>
  ) : null;
const lines = (l: Line[]): [string, number][] => l.map((x) => [x.name, x.balance]);
export function ProfitLoss() {
  const r = useRange();
  const { data: d, error } = useGet<{
    income: Line[];
    expense: Line[];
    totalIncome: number;
    totalExpense: number;
    profit: number;
  }>(r.q && `/reports/profit-and-loss?${r.q}`);
  const of = (g: string) => d!.expense.filter((x) => x.group === g);
  const pct = (n: number) =>
    d!.totalIncome ? `${((n / d!.totalIncome) * 100).toFixed(1)}% of income` : 'No income yet';
  return (
    <>
      <Head title="Profit and loss" sub={`${day(r.from)} to ${day(r.to)}`}>
        {d && (
          <Print name="Profit and loss" rows={[...lines(d.income), ...lines(d.expense), ['Net profit', d.profit]]} />
        )}
      </Head>
      {r.pick}
      {d ? (
        <>
          <Figs
            items={[
              ['Income', short(d.totalIncome)],
              [
                'Gross profit',
                short(d.totalIncome - total(of('Direct cost'))),
                pct(d.totalIncome - total(of('Direct cost'))),
              ],
              ['Net profit', short(d.profit), pct(d.profit)],
            ]}
          />
          <Pane flush>
            <table className="statement">
              <tbody>
                <Block title="Income" list={d.income} sum="Total income" />
                {[...new Set(d.expense.map((x) => x.group))].map((g) => (
                  <Block key={g} title={g} list={of(g)} sum={`Total ${g.toLowerCase()}`} />
                ))}
                <tr className="total">
                  <td>Net profit</td>
                  <td className="right">{inr(d.profit)}</td>
                </tr>
              </tbody>
            </table>
          </Pane>
        </>
      ) : (
        <Wait error={error} />
      )}
    </>
  );
}
export function BalanceSheet() {
  const [to, setTo] = useState(TODAY);
  const { data: d, error } = useGet<{
    assets: Line[];
    liabilities: Line[];
    equity: Line[];
    profit: number;
    totalAssets: number;
    totalLiabilitiesAndEquity: number;
    balanced: boolean;
  }>(to ? `/reports/balance-sheet?to=${to}` : undefined);
  const groups = (l: Line[]) =>
    [...new Set(l.map((x) => x.group))].map((g) => (
      <Block key={g} title={g} list={l.filter((x) => x.group === g)} sum={`Total ${g.toLowerCase()}`} />
    ));
  return (
    <>
      <Head title="Balance sheet" sub={`As of ${day(to)}`}>
        {d && (
          <>
            <Chip tone={d.balanced ? 'g' : 'x'}>{d.balanced ? 'Balanced' : 'Does not balance'}</Chip>
            <Print
              name="Balance sheet"
              rows={[
                ...lines(d.assets),
                ...lines(d.liabilities),
                ...lines(d.equity),
                ['Profit not yet closed', d.profit],
              ]}
            />
          </>
        )}
      </Head>
      <div style={{ maxWidth: 220 }}>
        <Input label="As of" type="date" value={to} onChange={setTo} />
      </div>
      {d ? (
        <div className="split">
          <Pane flush title="What the company owns">
            <table className="statement">
              <tbody>
                {groups(d.assets)}
                <tr className="total">
                  <td>Total assets</td>
                  <td className="right">{inr(d.totalAssets)}</td>
                </tr>
              </tbody>
            </table>
          </Pane>
          <Pane flush title="Who it belongs to">
            <table className="statement">
              <tbody>
                {groups(d.liabilities)}
                {groups(d.equity)}
                <tr>
                  <td>Profit not yet closed</td>
                  <td className="right">{inr(d.profit)}</td>
                </tr>
                <tr className="total">
                  <td>Total liabilities and equity</td>
                  <td className="right">{inr(d.totalLiabilitiesAndEquity)}</td>
                </tr>
              </tbody>
            </table>
          </Pane>
        </div>
      ) : (
        <Wait error={error} />
      )}
    </>
  );
}
export function CashFlow() {
  const r = useRange();
  const { data: d, error } = useGet<{
    opening: number;
    change: number;
    closing: number;
    rows: { code: string; name: string; part: string; amount: number }[];
  }>(r.q && `/reports/cash-flow?${r.q}`);
  return (
    <>
      <Head title="Cash flow" sub={`${day(r.from)} to ${day(r.to)}`}>
        {d && <Print name="Cash flow" rows={d.rows.map((x) => [x.name, x.amount])} />}
      </Head>
      {r.pick}
      {d ? (
        <>
          <Figs
            items={[
              ['Opening cash', short(d.opening)],
              ['Change', short(d.change)],
              ['Closing cash', short(d.closing), 'Bank and cash accounts'],
            ]}
          />
          <Pane flush>
            <table className="statement">
              <tbody>
                {['Operations', 'Investments', 'Financing'].map((p) => (
                  <Block
                    key={p}
                    title={p}
                    list={d.rows
                      .filter((x) => x.part === p)
                      .map((x) => ({ code: x.code, name: x.name, group: p, balance: x.amount }))}
                    sum={`Net cash from ${p.toLowerCase()}`}
                  />
                ))}
                <tr className="total">
                  <td>Closing cash</td>
                  <td className="right">{inr(d.closing)}</td>
                </tr>
              </tbody>
            </table>
          </Pane>
          <p className="small muted">Each line is the money that went through bank or cash for that account.</p>
        </>
      ) : (
        <Wait error={error} />
      )}
    </>
  );
}
export function PartyLedger() {
  const v = useRows('vouchers').filter((x) => x.status === 'Posted'),
    inv = useRows('clientInvoices'),
    sup = useRows('supplierInvoices', { status: ['Approved', 'Paid', 'Overdue'] }),
    ra = useRows('raBills').filter((r) => ['Approved', 'Paid'].includes(r.status));
  const [chosen, set] = useState('');
  const lines = [
    ...inv.map((x) => ({ d: x.date, who: x.client, doc: x.no, what: x.what, dr: x.amount, cr: 0 })),
    ...inv
      .filter((x) => x.received)
      .map((x) => ({
        d: x.due,
        who: x.client,
        doc: `Receipt for ${x.no}`,
        what: 'Payment received',
        dr: 0,
        cr: x.received,
      })),
    ...sup.map((x) => ({ d: x.date, who: x.supplier, doc: x.no, what: `Invoice for ${x.order}`, dr: 0, cr: x.amount })),
    ...ra.map((x) => ({ d: x.date, who: x.contractor, doc: x.no, what: 'RA bill', dr: 0, cr: x.net })),
    ...v
      .filter((x) => x.kind === 'Payment')
      .map((x) => ({ d: x.date, who: x.party, doc: x.no, what: x.note, dr: x.amount, cr: 0 })),
  ];
  const parties = [...new Set(lines.map((l) => l.who as string))].sort();
  const p = chosen || parties[0] || '';
  let run = 0;
  const own = lines
    .filter((l) => l.who === p)
    .sort((a, b) => a.d.localeCompare(b.d))
    .map((l) => ({ ...l, b: (run += l.dr - l.cr) }));
  return (
    <>
      <Head title="Party ledger" sub="All entries with one client, supplier or contractor">
        <Btn
          icon="download"
          onClick={() =>
            csv(
              `Ledger ${p}`,
              ['Date', 'Document', 'Description', 'Debit', 'Credit', 'Balance'],
              own.map((l) => [l.d, l.doc, l.what, l.dr, l.cr, l.b]),
            )
          }
        >
          Export
        </Btn>
      </Head>
      <div style={{ maxWidth: 360 }}>
        <Input label="Party" value={p} options={parties} onChange={(x) => x && set(x)} />
      </div>
      <Pane flush>
        <Table
          head={['Date', 'Document', 'Description', '>Debit', '>Credit', '>Balance']}
          rows={own.map((l) => [
            day(l.d),
            l.doc,
            l.what,
            l.dr ? inr(l.dr) : '',
            l.cr ? inr(l.cr) : '',
            `${inr(Math.abs(l.b))} ${l.b >= 0 ? 'Dr' : 'Cr'}`,
          ])}
          total={['', '', run >= 0 ? 'They owe you' : 'You owe them', '', '', inr(Math.abs(run))]}
        />
      </Pane>
    </>
  );
}
export function BankReconciliation() {
  const lines = useRows('bankLines'),
    b = useRows('banks')[0];
  if (!b)
    return (
      <div className="pane empty">
        <b>No bank account yet</b>
        <p>Add one under Bank accounts first.</p>
      </div>
    );
  const open = lines.filter((l) => l.status !== 'Matched'),
    left = open.reduce((n, l) => n + l.out - l.in, 0);
  return (
    <>
      <Head title="Bank reconciliation" sub={`${b.name}, ending ${b.ends}`}>
        <Btn
          disabled={!!open.length || !lines.length || b.matched === TODAY}
          kind="primary"
          onClick={async () => {
            await edit('banks', b._id, { matched: TODAY }, b.version);
            toast('Reconciliation finished');
          }}
        >
          Finish reconciliation
        </Btn>
      </Head>
      <Figs
        items={[
          ['Lines on the statement', lines.length],
          ['Matched', lines.length - open.length],
          ['Still to match', inr(Math.abs(left)), `${open.length} lines`],
        ]}
      />
      <Pane flush>
        <Table
          head={['Date', 'Bank description', '>Withdrawn', '>Deposited', 'Suggested match', 'Status', '']}
          rows={lines.map((l) => [
            day(l.date),
            l.text,
            l.out ? inr(l.out) : '',
            l.in ? inr(l.in) : '',
            l.match,
            <Chip>{l.status}</Chip>,
            <Actions e="bankLines" r={l} small />,
          ])}
        />
      </Pane>
    </>
  );
}
const reports: [string, string, string][] = [
  ['Project health', 'Progress, time and cost of every project', 'E176'],
  ['Cost variance', 'Budget, committed, actual and forecast by cost code', 'E177'],
  ['Procurement', 'Order value by supplier, material and project', 'E178'],
  ['Workforce', 'Workers present by site and project', 'E179'],
  ['Labour cost', 'Wages by site and period', 'E74'],
  ['Equipment utilisation', 'Working hours against available hours', 'E154'],
  ['PPE observations', 'People seen without protective equipment', 'E167'],
  ['Trial balance', 'All ledger balances', 'E134'],
  ['Profit and loss', 'Income and cost this year', 'E135'],
  ['Balance sheet', 'Assets, liabilities and equity', 'E136'],
  ['Cash flow', 'Where cash came from and went', 'E137'],
  ['Measurement abstract', 'Measured quantity by BOQ item', 'E140'],
];
export function ReportCentre() {
  const app = useApp();
  const open = reports.filter(([, , c]) => mayOpen(app.screens[c]));
  return (
    <>
      <Head title="Report centre" sub={`${open.length} reports. Each one can be exported.`}>
        <Link className="btn" to={screenPath('E180')}>
          Scheduled reports
        </Link>
      </Head>
      <div className="pane">
        {open.map(([a, b, c]) => (
          <div key={c} className="row between wrap" style={{ padding: '13px 16px', borderBottom: '1px solid #dfe5e3' }}>
            <div>
              <Link className="link" to={screenPath(c)}>
                {a}
              </Link>
              <p className="muted">{b}</p>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
export function ProjectHealth() {
  const p = useRows('projects'),
    i = useRows('issues').filter((x) => x.status !== 'Closed');
  return (
    <>
      <Head title="Project health" sub={`As of ${day(TODAY)}`}>
        <Btn icon="print" onClick={() => window.print()}>
          Print
        </Btn>
      </Head>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(320px,1fr))' }}>
        {p.map((x) => {
          const gap = x.done - x.planned,
            over = x.forecast - x.budget,
            n = i.filter((y) => y.project === x.name).length;
          return (
            <Pane
              key={x._id}
              title={<Link to={screenPath('E31', x._id)}>{x.name}</Link>}
              actions={<Chip>{x.status}</Chip>}
            >
              <div className="row between small">
                <span>{x.done}% done</span>
                <span className="muted">{x.planned}% planned</span>
              </div>
              <Bar value={x.done} mark={x.planned} />
              <div style={{ height: 8 }} />
              <KV
                items={[
                  ['Time', gap >= 0 ? `${gap} points ahead` : `${-gap} points behind`],
                  ['Cost', over > 0 ? `${short(over)} over` : over < 0 ? `${short(-over)} under` : 'On budget'],
                  ['Open issues', n],
                  ['Finish', day(x.finish)],
                ]}
              />
            </Pane>
          );
        })}
      </div>
    </>
  );
}
export function CostVariance() {
  const all = useRows('costs');
  const names = [...new Set(all.map((x) => x.project as string))].sort();
  const [chosen, set] = useState('');
  const project = chosen || names[0];
  const c = all.filter((x) => x.project === project);
  const max = Math.max(1, ...c.map((x) => Math.max(x.budget, x.forecast, x.committed))) * 1.03,
    w = 320,
    k = w / max,
    f = sum(c, 'forecast'),
    b = sum(c, 'budget');
  const part = (n: number) => (b ? `${Math.round((n / b) * 100)}% of budget` : '');
  const v = (n: number) => (
    <b style={{ color: n > 0 ? 'var(--red)' : 'var(--net)' }}>
      {n > 0 ? '+' : ''}
      {short(n)}
    </b>
  );
  return (
    <>
      <Head title="Cost variance" sub={project ? `${project}, as of ${day(TODAY)}` : undefined}>
        <Btn
          icon="download"
          onClick={() =>
            csv(
              'Cost variance',
              ['Code', 'Name', 'Budget', 'Committed', 'Actual', 'Forecast', 'Variance'],
              c.map((x) => [x.code, x.name, x.budget, x.committed, x.actual, x.forecast, x.forecast - x.budget]),
            )
          }
        >
          Export
        </Btn>
      </Head>
      {names.length > 1 && (
        <div style={{ maxWidth: 360 }}>
          <Input label="Project" value={project} options={names} onChange={(x) => x && set(x)} />
        </div>
      )}
      <Figs
        items={[
          ['Budget', short(b)],
          ['Committed', short(sum(c, 'committed')), part(sum(c, 'committed'))],
          ['Actual', short(sum(c, 'actual')), part(sum(c, 'actual'))],
          ['Forecast', short(f), `${short(Math.abs(f - b))} ${f > b ? 'over' : 'under'}`],
        ]}
      />
      <Pane
        flush
        title="By cost code"
        actions={
          <span className="small row wrap">
            <span>
              <i style={{ display: 'inline-block', width: 12, height: 12, background: '#0E5A47' }} /> Actual
            </span>
            <span>
              <i style={{ display: 'inline-block', width: 12, height: 12, background: '#A9CDBF' }} /> Committed
            </span>
            <span>
              <i style={{ display: 'inline-block', width: 3, height: 13, background: '#18231F' }} /> Budget
            </span>
            <span>
              <i style={{ display: 'inline-block', width: 3, height: 13, background: '#B93527' }} /> Forecast
            </span>
          </span>
        }
      >
        <Table
          head={['Cost code', 'Against budget', '>Budget', '>Committed', '>Actual', '>Forecast', '>Variance']}
          rows={c.map((x) => [
            `${x.code} ${x.name}`,
            <svg width={w + 6} height="24" role="img" aria-label={`Actual ${short(x.actual)} of ${short(x.budget)}`}>
              <rect y="4" width={x.committed * k} height="16" fill="#A9CDBF" />
              <rect y="4" width={x.actual * k} height="16" fill="#0E5A47" />
              <path d={`M${x.forecast * k} 0v24`} stroke="#B93527" strokeWidth="2.5" strokeDasharray="4 2" />
              <path d={`M${x.budget * k} 0v24`} stroke="#18231F" strokeWidth="2.5" />
            </svg>,
            short(x.budget),
            short(x.committed),
            short(x.actual),
            short(x.forecast),
            v(x.forecast - x.budget),
          ])}
          total={['Total', '', short(b), short(sum(c, 'committed')), short(sum(c, 'actual')), short(f), v(f - b)]}
        />
      </Pane>
    </>
  );
}
