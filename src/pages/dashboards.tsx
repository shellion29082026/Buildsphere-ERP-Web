import { Link, useNavigate } from 'react-router-dom';
import { can, useMe, useRows, type Rec } from '@buildsphere/data';
import {
  Actions,
  Avatar,
  Bar,
  Btn,
  Chip,
  Columns,
  Figs,
  HBars,
  Head,
  Pane,
  screenPath,
  short,
  sum,
  Table,
  day,
  inr,
  initials,
  daysBetween,
  greeting,
  inDays,
  longDay,
  monday,
  screenFor,
  TODAY,
  useApp,
} from '@buildsphere/ui';

const Attention = ({ items }: { items: [level: 'x' | 'y', title: string, note: string, to: string][] }) => (
  <div>
    {items.map(([c, a, b, to]) => (
      <div key={a} className="row" style={{ padding: '10px 0', borderBottom: '1px solid #dfe5e3' }}>
        <i style={{ width: 5, height: 36, flex: 'none', background: c === 'x' ? 'var(--red)' : 'var(--yel)' }} />
        <div>
          <Link className="link" to={to}>
            {a}
          </Link>
          <div className="small muted">{b}</div>
        </div>
      </div>
    ))}
  </div>
);
const kinds: Record<string, string> = {
  requisitions: 'Purchase',
  vouchers: 'Payment',
  budgetRevisions: 'Budget',
  raBills: 'Contractor',
  changes: 'Project',
  amendments: 'Contractor',
  dailyReports: 'Site',
  attendanceFixes: 'Attendance',
  moves: 'Stock',
  leaves: 'Leave',
  overtime: 'Overtime',
};
/** What the approval steps of the company put in front of this person. The server works this out. */
const useWaiting = () => {
  const app = useApp();
  return useRows('approvals').map((w) => {
    const page = screenFor(app, 'detail', w.resource);
    const list =
      screenFor(app, 'list', w.resource) ?? { vouchers: 'E123', moves: 'E99' }[w.resource as string] ?? 'E18';
    return {
      ...w,
      kind: kinds[w.resource] ?? 'Request',
      to: page ? screenPath(page, w._id) : screenPath(list),
    } as unknown as Rec & { kind: string; to: string };
  });
};
/** Money due in and out for each of the next six weeks, from open invoices and bills. */
const useCash = () => {
  const inv = useRows('clientInvoices').filter((x) => x.status !== 'Paid'),
    out = [
      ...useRows('bills').map((b) => ({ due: b.due, left: b.left })),
      ...useRows('supplierInvoices', { status: ['Approved', 'Overdue'] }).map((b) => ({ due: b.due, left: b.amount })),
    ];
  const first = monday();
  const weeks = Array.from({ length: 6 }, (_, i) => inDays(i * 7, first));
  const at = (due: string, i: number) => (i === 0 || due >= weeks[i]) && due < inDays(7, weeks[i]);
  return {
    weeks,
    coming: weeks.map((_, i) => inv.filter((x) => at(x.due, i)).reduce((n, x) => n + x.amount - x.received, 0) / 1e5),
    going: weeks.map((_, i) => out.filter((x) => at(x.due, i)).reduce((n, x) => n + x.left, 0) / 1e5),
  };
};
export function CompanyDashboard() {
  const me = useMe();
  const projects = useRows('projects').filter((p) => p.status !== 'Closed'),
    inv = useRows('clientInvoices'),
    bills = useRows('bills'),
    docs = useRows('compliance', { status: ['Expiring', 'Expired'] }),
    stock = useRows('stock').filter((s) => s.low),
    alerts = useRows('alerts', { status: 'New' });
  const waiting = useWaiting(),
    cash = useCash();
  const nav = useNavigate();
  const money = can('costs', 'view'),
    finance = can('clientInvoices', 'view');
  const budget = sum(projects, 'budget'),
    forecast = sum(projects, 'forecast'),
    due = inv.filter((i) => i.status !== 'Paid'),
    late = due.filter((i) => i.due < TODAY),
    owed = (l: Rec[]) => l.reduce((n, x) => n + x.amount - x.received, 0),
    lateBills = bills.filter((b) => b.status === 'Overdue');
  const behind = projects.filter((p) => ['Slipping', 'At risk'].includes(p.status));
  const care: [level: 'x' | 'y', title: string, note: string, to: string][] = [
    ...behind.map((p): (typeof care)[0] => [
      p.status === 'At risk' ? 'x' : 'y',
      `${p.name} is ${p.status.toLowerCase()}`,
      p.done < p.planned ? `${p.planned - p.done} points behind plan` : 'Check the plan',
      screenPath('E31', p._id),
    ]),
    ...(money
      ? projects
          .filter((p) => p.forecast > p.budget)
          .map((p): (typeof care)[0] => [
            'y',
            `${p.name} forecast is ${short(p.forecast - p.budget)} over`,
            'Compare cost codes',
            screenPath('E177'),
          ])
      : []),
    ...(late.length
      ? [
          [
            'x',
            `${late.length} client ${late.length === 1 ? 'invoice is' : 'invoices are'} late`,
            short(owed(late)),
            screenPath('E145'),
          ] as (typeof care)[0],
        ]
      : []),
    ...docs
      .slice(0, 3)
      .map((d): (typeof care)[0] => [
        d.status === 'Expired' ? 'x' : 'y',
        `${d.doc} ${d.status === 'Expired' ? 'expired' : 'expires'} ${day(d.expires)}`,
        d.holder,
        screenPath('E78'),
      ]),
    ...(stock.length
      ? [
          [
            'y',
            `${stock.length} materials are below reorder level`,
            stock
              .slice(0, 2)
              .map((x) => x.material)
              .join(', '),
            screenPath('E93'),
          ] as (typeof care)[0],
        ]
      : []),
    ...(alerts.length
      ? [
          [
            'y',
            `${alerts.length} camera alerts wait for review`,
            alerts[0].title,
            screenPath('E188'),
          ] as (typeof care)[0],
        ]
      : []),
  ];
  return (
    <>
      <Head
        title={`${greeting()}, ${me.user.name.split(' ')[0]}`}
        sub={`${projects.length} ${projects.length === 1 ? 'project' : 'projects'}. ${behind.length ? `${behind.length} ${behind.length === 1 ? 'needs' : 'need'} your attention today.` : 'All are on plan.'}`}
      />
      <Figs
        items={[
          ...(money
            ? ([
                ['Approved budget', short(budget), `${projects.length} projects`],
                [
                  'Forecast at completion',
                  short(forecast),
                  forecast > budget ? `${short(forecast - budget)} over budget` : 'Within budget',
                ],
              ] as [string, string, string][])
            : ([['Projects', projects.length, `${behind.length} behind plan`]] as [string, number, string][])),
          ...(finance
            ? ([
                ['Receivable from clients', short(owed(due)), `${short(owed(late))} overdue`],
                [
                  'Payable to vendors',
                  short(sum(bills, 'left')),
                  `${lateBills.length} ${lateBills.length === 1 ? 'bill' : 'bills'} overdue`,
                ],
              ] as [string, string, string][])
            : []),
          ...(money && finance
            ? []
            : ([['Waiting for you', waiting.length, 'Approvals']] as [string, number, string][])),
        ]}
      />
      <div className="split">
        <div className="col wide">
          <Pane flush title="Projects">
            {projects.length ? (
              <Table
                head={['Project', 'Progress against plan', ...(money ? ['>Budget', '>Forecast'] : []), 'Status']}
                rows={projects.map((p) => [
                  <Link className="link" to={screenPath('E31', p._id)}>
                    {p.name}
                  </Link>,
                  <div style={{ minWidth: 180 }}>
                    <div className="row between small">
                      <span>{p.done}% done</span>
                      <span className="muted">{p.planned}% planned</span>
                    </div>
                    <Bar value={p.done} mark={p.planned} />
                  </div>,
                  ...(money ? [short(p.budget), short(p.forecast)] : []),
                  <Chip>{p.status}</Chip>,
                ])}
              />
            ) : (
              <div className="empty">
                <b>No projects yet</b>
                <p>Set up your company, then add the first project.</p>
                <Link className="btn primary" to={screenPath('E05')}>
                  Start setup
                </Link>
              </div>
            )}
          </Pane>
          {finance && (
            <Pane title="Due in the next 6 weeks">
              <Columns
                unit="₹ lakh"
                labels={cash.weeks.map((w) => day(w, false))}
                series={[
                  { name: 'Coming in', color: '#0E5A47', values: cash.coming },
                  { name: 'Going out', color: '#F0B41C', values: cash.going },
                ]}
              />
              <p className="small muted">Taken from open invoices and bills. Late amounts are in the first week.</p>
            </Pane>
          )}
        </div>
        <div className="col fix">
          <Pane title="Waiting for your approval">
            {waiting.slice(0, 4).map((w) => (
              <div key={w._id} className="kv">
                <Link to={w.to} className="link">
                  {w.title}
                </Link>
                <b className="nowrap">{w.amount ? short(w.amount) : ''}</b>
              </div>
            ))}
            {waiting.length ? (
              <Btn kind="primary" style={{ marginTop: 14 }} onClick={() => nav(screenPath('E18'))}>
                Review all {waiting.length}
              </Btn>
            ) : (
              <p className="muted">Nothing is waiting.</p>
            )}
          </Pane>
          <Pane title="Needs attention">
            {care.length ? <Attention items={care.slice(0, 6)} /> : <p className="muted">Nothing needs attention.</p>}
          </Pane>
        </div>
      </div>
    </>
  );
}
export function MyApprovals() {
  const list = useWaiting();
  const total = list.reduce((n, x) => n + x.amount, 0);
  return (
    <>
      <Head title="My approvals" sub={list.length ? `${list.length} waiting, ${short(total)} in value` : undefined} />
      {list.length ? (
        <div className="pane">
          {list.map((w) => (
            <div
              key={w._id}
              className="row between wrap"
              style={{ padding: '14px 16px', borderBottom: '1px solid #dfe5e3' }}
            >
              <div style={{ flex: '1 1 300px' }}>
                <div className="row wrap">
                  <Link className="link" to={w.to}>
                    {w.title}
                  </Link>
                  <Chip tone="u">{w.kind}</Chip>
                </div>
                <p className="muted">{[w.project, w.detail].filter(Boolean).join('. ')}</p>
              </div>
              <b style={{ fontSize: 17 }}>{w.amount ? inr(w.amount) : ''}</b>
              <div className="row wrap">
                <Actions e={w.resource} r={w} small />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="pane empty">
          <b>You are up to date</b>
          <p>New requests will show here.</p>
        </div>
      )}
    </>
  );
}
export function FinanceDashboard() {
  const inv = useRows('clientInvoices').filter((i) => i.status !== 'Paid'),
    bills = useRows('bills').filter((b) => b.left > 0),
    banks = useRows('banks');
  const bucket = (l: typeof inv, k: string): [string, number][] =>
    [
      ['Not due yet', (d: number) => d <= 0],
      ['1 to 30 days late', (d: number) => d > 0 && d <= 30],
      ['31 to 60 days late', (d: number) => d > 30 && d <= 60],
      ['More than 60 days late', (d: number) => d > 60],
    ].map(([a, t]) => [
      a as string,
      l.filter((r) => (t as (d: number) => boolean)(r.age)).reduce((n, r) => n + r[k], 0),
    ]);
  return (
    <>
      <Head title="Finance dashboard" sub="Money in, money out and what is late" />
      <Figs
        items={[
          ['In the bank', short(sum(banks, 'book')), 'Book balance'],
          ['To receive', short(sum(inv, 'amount') - sum(inv, 'received'))],
          ['To pay', short(sum(bills, 'left'))],
          ['After both', short(sum(banks, 'book') + sum(inv, 'amount') - sum(inv, 'received') - sum(bills, 'left'))],
        ]}
      />
      <div className="split">
        <Pane title="Receivable by age">
          <HBars
            items={bucket(
              inv.map((i) => ({ ...i, amount: i.amount - i.received })),
              'amount',
            )}
            fmt={short}
          />
        </Pane>
        <Pane title="Payable by age">
          <HBars items={bucket(bills, 'left')} fmt={short} />
        </Pane>
      </div>
      <Pane flush title="Next payments">
        <Table
          head={['Bill', 'Party', 'Due', '>Amount', 'Status']}
          rows={[...bills]
            .sort((a, b) => a.due.localeCompare(b.due))
            .map((b) => [
              <Link className="link" to={screenPath('E128')}>
                {b.no}
              </Link>,
              b.party,
              day(b.due),
              inr(b.left),
              <Chip>{b.status}</Chip>,
            ])}
        />
      </Pane>
    </>
  );
}
export function ProcurementDashboard() {
  const pr = useRows('requisitions'),
    po = useRows('orders'),
    sup = useRows('suppliers'),
    rfq = useRows('rfqs', { status: 'Open' });
  const open = po.filter((o) => !['Received', 'Declined'].includes(o.status));
  return (
    <>
      <Head title="Procurement dashboard" sub="From request to delivery" />
      <Figs
        items={[
          [
            'Requests waiting',
            pr.filter((r) => r.status === 'Waiting').length,
            short(
              sum(
                pr.filter((r) => r.status === 'Waiting'),
                'amount',
              ),
            ),
          ],
          ['Quotations open', rfq.length, rfq[0] ? `${rfq[0].no} closes ${day(rfq[0].closes, false)}` : 'None'],
          ['Orders on the way', open.length, short(sum(open, 'amount'))],
          ['Late deliveries', open.filter((o) => o.due < TODAY).length, 'Past the date on the order'],
        ]}
      />
      <div className="split">
        <Pane flush className="wide" title="Deliveries due">
          <Table
            head={['Order', 'Material', 'Supplier', 'Due', 'Status']}
            rows={open.map((o) => [
              <Link className="link" to={screenPath('E114', o._id)}>
                {o.no}
              </Link>,
              `${o.item}, ${o.qty} ${o.unit}`,
              o.supplier,
              <span className={o.due < TODAY ? 'bold' : ''} style={{ color: o.due < TODAY ? 'var(--red)' : undefined }}>
                {day(o.due)}
                {o.due < TODAY ? `, ${daysBetween(o.due, TODAY)} days late` : ''}
              </span>,
              <Chip>{o.status}</Chip>,
            ])}
          />
        </Pane>
        <Pane title="Suppliers delivering on time">
          <HBars
            items={sup.map((s): [string, number] => [s.name, s.ontime]).sort((a, b) => b[1] - a[1])}
            fmt={(n) => `${n}%`}
          />
        </Pane>
      </div>
    </>
  );
}
export function SiteDashboard() {
  const sites = useRows('sites', { status: 'Active' }),
    rep = [...useRows('dailyReports')].sort((a, b) => b.date.localeCompare(a.date)),
    hurt = [...useRows('incidents')].filter((i) => i.hurt > 0).sort((a, b) => b.when.localeCompare(a.when)),
    issues = useRows('issues').filter((i) => i.status !== 'Closed');
  const missing = sites.filter((x) => !rep.some((r) => r.siteId === x._id && r.date === inDays(-1)));
  return (
    <>
      <Head title="Site activity" sub={longDay()} />
      <Figs
        items={[
          ['Workers present', sum(sites, 'workers'), `${sites.length} sites`],
          [
            'Reports for yesterday',
            `${sites.length - missing.length} of ${sites.length}`,
            missing.length
              ? `Missing: ${missing
                  .map((x) => x.name)
                  .slice(0, 3)
                  .join(', ')}`
              : 'All sites sent one',
          ],
          ['Open issues', issues.length],
          ...(can('incidents', 'view')
            ? ([
                [
                  'Days without injury',
                  hurt[0] ? daysBetween(hurt[0].when, TODAY) : 'No injury',
                  hurt[0] ? `Last: ${hurt[0].place}, ${day(hurt[0].when)}` : 'on record',
                ],
              ] as [string, string | number, string][])
            : []),
        ]}
      />
      <div className="split">
        <Pane className="wide" title="Workers by site">
          <HBars items={sites.map((s): [string, number] => [s.name, s.workers])} fmt={String} />
        </Pane>
        <Pane title="Latest reports">
          {rep.slice(0, 5).map((r) => (
            <div key={r._id} className="row" style={{ padding: '9px 0', borderBottom: '1px solid #dfe5e3' }}>
              <Avatar>{initials(r.by)}</Avatar>
              <div style={{ flex: 1 }}>
                <Link className="link" to={screenPath('E41', r._id)}>
                  {r.site}
                </Link>
                <div className="small muted">
                  {day(r.date)}, {r.present} present
                </div>
              </div>
              <Chip>{r.status}</Chip>
            </div>
          ))}
        </Pane>
      </div>
      <Pane flush title="Open issues">
        <Table
          head={['Issue', 'Project', 'Impact', 'Owner', 'Status']}
          rows={issues.map((i) => [
            <Link className="link" to={screenPath('E42')}>
              {i.title}
            </Link>,
            i.project,
            i.impact,
            i.owner,
            <Chip>{i.status}</Chip>,
          ])}
        />
      </Pane>
    </>
  );
}
