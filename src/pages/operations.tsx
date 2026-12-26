import { useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { allowed, api, ApiError, can, put, refresh, useGet, useRows, useRowsSoon, type Rec } from '@buildsphere/data';
import {
  Actions,
  Avatar,
  Btn,
  Chip,
  csv,
  day,
  Dialog,
  Files,
  Head,
  inDays,
  initials,
  Input,
  inr,
  KV,
  monday,
  num,
  Pane,
  RecordDrawer,
  RecordForm,
  RecordList,
  screenPath,
  Seg,
  short,
  Table,
  Thread,
  toast,
  TODAY,
} from '@buildsphere/ui';

type MusterRow = {
  workerId: string;
  name: string;
  trade: string;
  employer: string;
  wage: number;
  marks: Record<string, string>;
  days: number;
  earned: number;
};
const after: Record<string, string> = { '': 'P', P: 'H', H: 'A', A: 'P' };
const words: Record<string, string> = { P: 'present', H: 'half day', A: 'absent' };
const worth = (c?: string) => (c === 'P' ? 1 : c === 'H' ? 0.5 : 0);
export function Muster() {
  const sites = useRows('sites', { status: 'Active' }),
    fixes = useRows('attendanceFixes', { status: 'Waiting' });
  const [chosen, setSite] = useState('');
  const [from, setFrom] = useState(monday());
  const site = chosen || sites[0]?._id;
  const days = Array.from({ length: 6 }, (_, i) => inDays(i, from));
  const to = days[5];
  const { data, error } = useGet<{ data: MusterRow[] }>(site && `/attendance?from=${from}&to=${to}&siteId=${site}`);
  // Marks show at once and are sent in the background.
  const [sent, setSent] = useState<Record<string, string>>({});
  const list = data?.data ?? [];
  const mark = (w: MusterRow, d: string) => sent[`${w.workerId} ${d}`] ?? w.marks[d] ?? '';
  const worked = (w: MusterRow) => days.reduce((n, d) => n + worth(mark(w, d)), 0);
  const mayMark = allowed('attendance', 'create');
  const turn = async (w: MusterRow, d: string) => {
    const next = after[mark(w, d)];
    const k = `${w.workerId} ${d}`;
    setSent((x) => ({ ...x, [k]: next }));
    const undo = () => setSent(({ [k]: _, ...x }) => x);
    try {
      const r = await api('POST', '/attendance', { date: d, marks: [{ workerId: w.workerId, mark: next }] });
      if (r.conflicts.length) {
        undo();
        toast('This day is approved. Ask for a correction instead.', true);
      }
    } catch (x) {
      undo();
      toast((x as Error).message, true);
    }
  };
  const move = (n: number) => {
    setSent({});
    setFrom(inDays(n * 7, from));
  };
  const label = (d: string) =>
    new Date(d + 'T00:00:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric' });
  const total = list.reduce((n, w) => n + worked(w) * w.wage, 0);
  return (
    <>
      <Head title="Muster roll" sub={`${day(from)} to ${day(to)}`}>
        <Btn onClick={() => move(-1)}>Week before</Btn>
        <Btn disabled={from >= monday()} onClick={() => move(1)}>
          Week after
        </Btn>
        <Btn
          icon="download"
          disabled={!list.length}
          onClick={() =>
            csv(
              'Muster roll',
              ['Worker', 'Trade', ...days, 'Days', 'Earned'],
              list.map((w) => [w.name, w.trade, ...days.map((d) => mark(w, d)), worked(w), worked(w) * w.wage]),
            )
          }
        >
          Export
        </Btn>
        {allowed('attendance', 'approve') && (
          <Btn
            kind="primary"
            disabled={!list.length}
            onClick={async () => {
              const r = await api('POST', '/attendance/approve', { siteId: site, from, to });
              setSent({});
              refresh();
              toast(r.approved ? `${r.approved} marks approved` : 'Everything in this week was already approved');
            }}
          >
            Approve week
          </Btn>
        )}
      </Head>
      <div style={{ maxWidth: 360 }}>
        <Input
          label="Site"
          value={site}
          pairs={sites.map((x) => [x._id, x.name])}
          onChange={(x) => {
            setSent({});
            setSite(x);
          }}
        />
      </div>
      {fixes.length > 0 && (
        <p className="note">
          <b>
            {fixes.length} {fixes.length === 1 ? 'correction is' : 'corrections are'} waiting.
          </b>{' '}
          <Link className="link" to={screenPath('E65')}>
            Review corrections
          </Link>
        </p>
      )}
      {!list.length ? (
        <div className="pane empty">
          <b>{error ?? (data ? 'No active workers at this site' : site ? 'Loading' : 'Add a site first')}</b>
          {data && <p>Add workers and choose this site for them.</p>}
        </div>
      ) : (
        <Pane flush>
          <Table
            head={['Worker', 'Trade', ...days.map(label), '>Days', '>Daily wage', '>Earned']}
            rows={list.map((w) => [
              <span className="row">
                <Avatar>{initials(w.name)}</Avatar>
                <Link className="link nowrap" to={screenPath('E59', w.workerId)}>
                  {w.name}
                </Link>
              </span>,
              w.trade,
              ...days.map((d) => {
                const c = mark(w, d);
                return (
                  <button
                    className={`chip ${{ P: 'g', H: 'y', A: 'x' }[c] ?? ''}`}
                    style={{
                      width: 36,
                      height: 30,
                      justifyContent: 'center',
                      border: c ? 0 : '1px solid var(--line)',
                      background: c ? undefined : '#fff',
                    }}
                    disabled={!mayMark || d > TODAY}
                    aria-label={`${w.name}, ${label(d)}: ${words[c] ?? 'not marked'}`}
                    onClick={() => turn(w, d)}
                  >
                    {c}
                  </button>
                );
              }),
              worked(w).toFixed(1),
              inr(w.wage),
              inr(worked(w) * w.wage),
            ])}
            total={[
              'Total',
              '',
              ...days.map(() => ''),
              list.reduce((n, w) => n + worked(w), 0).toFixed(1),
              '',
              inr(total),
            ]}
          />
        </Pane>
      )}
      <p className="small muted">
        P present, H half day, A absent. Select a mark to change it. Approved days change only through a correction.
      </p>
    </>
  );
}
const Nothing = ({ title, note }: { title: string; note: string }) => (
  <div className="pane empty">
    <b>{title}</b>
    <p>{note}</p>
  </div>
);
export function RaBill() {
  const { id } = useParams();
  const bills = useRows('raBills');
  const b = id ? bills.find((x) => x._id === id) : bills[0];
  const ms = useRows('measurements').filter((m) => m.bill && m.bill === b?.no);
  if (!b)
    return (
      <Nothing
        title={id ? 'This bill was not found' : 'No RA bills yet'}
        note="Contractors make a bill from the measurements you accept."
      />
    );
  const steps = ['Submitted', 'Site verified', 'Project approval', 'Finance check', 'Payment'];
  const at = { Waiting: 2, Returned: 1, Approved: 3, Paid: 5 }[b.status as string] ?? 2;
  return (
    <>
      <Head title={`RA bill ${b.no}`} sub={`${b.contractor}, work order ${b.order}`}>
        <Chip>{b.status}</Chip>
        <Actions e="raBills" r={b} />
      </Head>
      <div className="steps">
        {steps.map((s, i) => (
          <div key={s} className={i < at ? 'done' : i === at ? 'now' : ''}>
            <b>{s}</b>
            <div className="small muted">{i < at ? 'Done' : i === at ? 'Now' : 'Waiting'}</div>
          </div>
        ))}
      </div>
      <Pane flush title="Measured work">
        {ms.length ? (
          <Table
            head={['Work item', 'Place', '>Claimed', '>Accepted', 'Unit', 'Verified by', 'Status']}
            rows={ms.map((m) => [
              m.item,
              m.place,
              num(m.claimed),
              <span style={{ color: m.accepted < m.claimed ? 'var(--red)' : undefined }}>{num(m.accepted)}</span>,
              m.unit,
              m.by,
              <Chip>{m.status}</Chip>,
            ])}
          />
        ) : (
          <p className="pad muted">No measurements are linked to this bill.</p>
        )}
      </Pane>
      <div className="split">
        <div className="wide">
          <Files e="raBills" id={b._id} title="Files" />
        </div>
        <Pane title="Amount to pay">
          <KV
            items={[
              ['Work done', inr(b.work)],
              ['Add GST', inr(b.gst)],
              ['Less retention', inr(-b.retention)],
              ['Less TDS', inr(-b.tds)],
              ['Less advance recovery', inr(-b.recovery)],
            ]}
          />
          <div className="row between" style={{ paddingTop: 14 }}>
            <b>Net payable</b>
            <b style={{ fontSize: 26, fontStretch: '110%' }}>{inr(b.net)}</b>
          </div>
          <p className="small muted" style={{ marginTop: 10 }}>
            Tax rates are examples and are set by each company.
          </p>
        </Pane>
      </div>
    </>
  );
}
export function StockOnHand() {
  const all = useRows('stock'),
    moves = useRows('moves');
  const [store, setStore] = useState('All stores');
  const [on, setOn] = useState('');
  const nav = useNavigate();
  const list = all.filter((s) => store === 'All stores' || s.store === store);
  const free = (s: Rec) => +(s.onhand - s.reserved).toFixed(2);
  const low = all.filter((s) => free(s) < s.reorder);
  const sel = list.find((s) => s._id === on) ?? list[0];
  const u = (n: number, s: Rec) => `${num(n)} ${s.unit}`;
  return (
    <>
      <Head title="Stock on hand" sub="Balances come from the stock ledger and cannot be typed over">
        <Btn onClick={() => nav(screenPath('E101'))}>Stock count</Btn>
        <Btn onClick={() => nav(screenPath('E97'))}>Transfer</Btn>
        <Btn kind="primary" icon="plus" onClick={() => nav(screenPath('E95'))}>
          Receive material
        </Btn>
      </Head>
      <div className="row wrap">
        <Seg
          label="Store"
          value={store}
          options={['All stores', ...new Set(all.map((s) => s.store as string))]}
          onChange={setStore}
        />
        {low.length > 0 && <Chip tone="x">{`${low.length} below reorder level`}</Chip>}
        <b style={{ marginLeft: 'auto' }}>{short(list.reduce((n, s) => n + s.onhand * s.rate, 0))} in stock</b>
      </div>
      <Pane flush>
        <Table
          head={[
            'Material',
            'Store',
            '>On hand',
            '>Reserved',
            '>Available',
            '>In transit',
            '>Reorder at',
            '>Value',
            '',
          ]}
          on={list.indexOf(sel)}
          rows={list.map((s) => [
            <button className="link" onClick={() => setOn(s._id)}>
              {s.material}
            </button>,
            s.store,
            u(s.onhand, s),
            u(s.reserved, s),
            u(free(s), s),
            s.transit ? u(s.transit, s) : 'None',
            u(s.reorder, s),
            inr(s.onhand * s.rate),
            free(s) < s.reorder && can('requisitions', 'create') ? (
              <Btn
                kind="sm"
                onClick={() => {
                  nav(screenPath('E105'), {
                    state: {
                      values: {
                        material: s.materialId,
                        qty: s.reorder * 2,
                        unit: s.unit,
                        amount: s.reorder * 2 * s.rate,
                        reason: `Below reorder level at ${s.store}`,
                      },
                    },
                  });
                }}
              >
                Request more
              </Btn>
            ) : (
              <Chip tone={free(s) < s.reorder ? 'x' : 'g'}>{free(s) < s.reorder ? 'Low' : 'Enough'}</Chip>
            ),
          ])}
        />
      </Pane>
      {!list.length && (
        <p className="note">No stock yet. Receive goods against an order, or record a material receipt.</p>
      )}
      {sel && (
        <Pane flush title={`Latest movements, ${sel.material}`}>
          <Table
            head={['Date', 'Movement', 'Document', 'To or from', '>Quantity', 'By']}
            rows={moves
              .filter((m) => m.materialId === sel.materialId)
              .slice(0, 20)
              .map((m) => [
                day(m.date),
                m.kind,
                m.no,
                m.other,
                `${['Receipt', 'Return'].includes(m.kind) || (m.kind === 'Adjustment' && m.qty > 0) ? '+' : '−'}${num(Math.abs(m.qty))} ${m.unit}`,
                m.by,
              ])}
          />
        </Pane>
      )}
    </>
  );
}
const Batches = () => (
  <>
    <Head title="Batch and barcode labels" />
    <RecordList e="batches" title="Batches" />
  </>
);
/** Code 39: three wide bars or gaps in every nine. Any ordinary scanner can read it. */
const code39 = Object.fromEntries(
  '0:000110100 1:100100001 2:001100001 3:101100000 4:000110001 5:100110000 6:001110000 7:000100101 8:100100100 9:001100100 A:100001001 B:001001001 C:101001000 D:000011001 E:100011000 F:001011000 G:000001101 H:100001100 I:001001100 J:000011100 K:100000011 L:001000011 M:101000010 N:000010011 O:100010010 P:001010010 Q:000000111 R:100000110 S:001000110 T:000010110 U:110000001 V:011000001 W:111000000 X:010010001 Y:110010000 Z:011010000 -:010000101 .:110000100 *:010010100'
    .split(' ')
    .map((x) => [x[0], x.slice(2)]),
) as Record<string, string>;
function Barcode({ text }: { text: string }) {
  const s = `*${text.toUpperCase().replace(/[^0-9A-Z.-]/g, '-')}*`;
  let x = 20;
  const bars = [...s].flatMap((c, i) => {
    const out = [...code39[c]].map((w, k) => {
      const width = w === '1' ? 5 : 2;
      const r = k % 2 ? null : <rect key={`${i}-${k}`} x={x} width={width} height="60" />;
      x += width;
      return r;
    });
    x += 2;
    return out;
  });
  return (
    <svg
      viewBox={`0 0 ${x + 20} 60`}
      style={{ width: '100%', marginTop: 12, background: '#fff' }}
      role="img"
      aria-label={`Barcode ${text}`}
    >
      {bars}
    </svg>
  );
}
export function BatchLabels() {
  const list = useRows('batches');
  const [on, set] = useState('');
  const b = list.find((x) => x._id === on) ?? list[0];
  const [adding, setAdding] = useState(false);
  if (!b) return <Batches />;
  return (
    <>
      {adding && (
        <Dialog drawer title="Add batch" onClose={() => setAdding(false)}>
          <RecordForm e="batches" onDone={() => setAdding(false)} onCancel={() => setAdding(false)} />
        </Dialog>
      )}
      <Head title="Batch and barcode labels" sub="Print a label for each batch so it can be scanned on issue">
        {can('batches', 'create') && (
          <Btn icon="plus" onClick={() => setAdding(true)}>
            Add batch
          </Btn>
        )}
        <Btn icon="print" kind="primary" onClick={() => window.print()}>
          Print label
        </Btn>
      </Head>
      <div className="split">
        <Pane flush className="wide">
          <Table
            head={['Batch', 'Material', '>Quantity', 'Made on', 'Use before', 'Certificate', 'Status']}
            on={list.indexOf(b)}
            rows={list.map((x) => [
              <button className="link" onClick={() => set(x._id)}>
                {x.code}
              </button>,
              x.material,
              x.qty,
              day(x.made),
              day(x.expires),
              x.cert,
              <Chip>{x.status}</Chip>,
            ])}
          />
        </Pane>
        <Pane title="Label">
          <div style={{ border: '2px solid var(--ink)', padding: 18, maxWidth: 360 }}>
            <b style={{ fontSize: 19 }}>{b.material}</b>
            <p>{b.code}</p>
            <p>Use before {day(b.expires)}</p>
            <Barcode text={b.code} />
          </div>
        </Pane>
      </div>
    </>
  );
}
export function MarketplaceSearch() {
  const all = useRows('listings', { status: 'Listed' });
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const [open, setOpen] = useState<string>();
  const nav = useNavigate();
  const list = all.filter(
    (l) => (!cat || l.category === cat) && `${l.name} ${l.supplier} ${l.spec}`.toLowerCase().includes(q.toLowerCase()),
  );
  const ask = (l: Rec) => {
    nav(screenPath('E110'), { state: { values: { item: l.name, unit: l.unit, note: `Started from ${l.supplier}` } } });
  };
  return (
    <>
      <Head title="Marketplace search" sub="Find materials from suppliers who deliver to your sites" />
      <div className="grid">
        <Input label="Search" value={q} onChange={setQ} />
        <Input
          label="Category"
          value={cat}
          options={[...new Set(all.map((l) => l.category as string))]}
          onChange={setCat}
        />
      </div>
      {list.length ? (
        <div className="photos" style={{ gridTemplateColumns: 'repeat(auto-fill,minmax(270px,1fr))' }}>
          {list.map((l) => (
            <article key={l._id} className="pane pad col" style={{ gap: 8 }}>
              <button className="link" style={{ fontSize: 16 }} onClick={() => setOpen(l._id)}>
                {l.name}
              </button>
              <span className="muted">{l.supplier}</span>
              <span>{l.spec}</span>
              <b style={{ fontSize: 20 }}>
                {inr(l.price)} <span className="small muted">per {l.unit}, guide price</span>
              </b>
              <span className="small">
                {l.stock}, {l.lead} days to {l.area}
              </span>
              {can('rfqs', 'create') && (
                <Btn style={{ marginTop: 'auto' }} onClick={() => ask(l)}>
                  Request quotation
                </Btn>
              )}
            </article>
          ))}
        </div>
      ) : (
        <div className="pane empty">
          <b>No products match</b>
          <p>Try a shorter word or another category.</p>
        </div>
      )}
      {open && <RecordDrawer e="listings" id={open} onClose={() => setOpen(undefined)} />}
    </>
  );
}
export function QuotationComparison() {
  const quotes = useRows('quotations'),
    rfqs = useRows('rfqs').filter((r) => quotes.some((q) => q.rfqId === r._id));
  const [no, setNo] = useState('');
  const rfq = rfqs.find((r) => r._id === no) ?? rfqs.find((r) => r.status === 'Open') ?? rfqs[0];
  if (!rfq)
    return (
      <Nothing title="No quotations to compare" note="Quotations show here after suppliers answer your requests." />
    );
  return (
    <Compare
      key={rfq._id}
      rfq={rfq}
      quotes={quotes.filter((q) => q.rfqId === rfq._id)}
      pick={
        <Input
          label="Request"
          value={rfq._id}
          pairs={rfqs.map((r) => [r._id, `${r.no}, ${r.item}`])}
          onChange={(v) => v && setNo(v)}
        />
      }
    />
  );
}
function Compare({ rfq, quotes, pick: requests }: { rfq: Rec; quotes: Rec[]; pick: ReactNode }) {
  const approved = useRows('requisitions', { status: 'Approved' });
  const list = quotes.map((q) => {
    const material = q.rate * q.qty,
      net = material + q.freight;
    return { q, material, net, tax: (net * q.gst) / 100, total: net * (1 + q.gst / 100), late: q.arrives > rfq.needed };
  });
  const live = list.filter((x) => x.q.status !== 'Rejected');
  const base = live.length ? live : list;
  const lowest = base.reduce((a, b) => (b.total < a.total ? b : a)),
    onTime = base.filter((x) => !x.late),
    best = onTime.length ? onTime.reduce((a, b) => (b.total < a.total ? b : a)) : lowest;
  const [pick, setPick] = useState('');
  const [why, setWhy] = useState('');
  const [request, setRequest] = useState('');
  const [err, setErr] = useState('');
  const nav = useNavigate();
  const chosen = list.find((x) => x.q._id === pick) ?? list.find((x) => x.q.status === 'Selected') ?? best;
  const placed = rfq.status !== 'Open' || !can('orders', 'create');
  const order = async () => {
    if (chosen !== lowest && !why.trim()) return setErr('Give a reason, because the lowest total was not chosen');
    const po = put(
      'orders',
      await api('POST', `/quotations/${chosen.q._id}/order`, {
        ...(why.trim() && { reason: why.trim() }),
        ...(request && { requisitionId: request }),
      }),
    );
    toast(`${po.no} created`);
    nav(screenPath('E114', po._id));
  };
  const cells: [string, (x: (typeof list)[0]) => React.ReactNode][] = [
    ['Rate', (x) => inr(x.q.rate)],
    [`Material, ${rfq.qty} ${rfq.unit}`, (x) => inr(x.material)],
    ['Freight', (x) => (x.q.freight ? inr(x.q.freight) : 'Included')],
    ['Before tax', (x) => inr(x.net)],
    ['GST', (x) => inr(x.tax)],
    ['Total delivered', (x) => <b style={{ fontSize: 19 }}>{inr(x.total)}</b>],
    [
      'Arrives',
      (x) => (
        <>
          {day(x.q.arrives)} {x.late && <b style={{ color: 'var(--red)' }}>after need date</b>}
        </>
      ),
    ],
    ['Payment terms', (x) => x.q.terms],
    ['Test certificate', (x) => x.q.cert],
  ];
  return (
    <>
      <Head
        title="Compare quotations"
        sub={`${rfq.no}. ${rfq.item}, ${rfq.qty} ${rfq.unit}, needed by ${day(rfq.needed)}`}
      >
        <Btn kind="primary" disabled={placed} onClick={order}>
          {rfq.status !== 'Open' ? `Request is ${String(rfq.status).toLowerCase()}` : `Order from ${chosen.q.supplier}`}
        </Btn>
      </Head>
      <div style={{ maxWidth: 420 }}>{requests}</div>
      <div className="pane scroll">
        <table style={{ fontSize: 15 }}>
          <thead>
            <tr>
              <th style={{ width: 180 }} />
              {list.map((x) => (
                <th key={x.q._id} style={{ padding: 16, background: x === chosen ? 'var(--wash)' : undefined }}>
                  <label className="row" style={{ fontSize: 17, color: 'var(--ink)' }}>
                    <input type="radio" name="q" checked={x === chosen} onChange={() => setPick(x.q._id)} />
                    {x.q.supplier}
                  </label>
                  <div className="row" style={{ marginTop: 6 }}>
                    {x === best && <Chip tone="g">Recommended</Chip>}
                    {x === lowest && <Chip tone="u">Lowest total</Chip>}
                    {x.late && <Chip tone="y">Arrives late</Chip>}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {cells.map(([a, f]) => (
              <tr key={a}>
                <td className="muted">{a}</td>
                {list.map((x) => (
                  <td
                    key={x.q._id}
                    style={{ padding: '10px 16px', background: x === chosen ? 'var(--wash)' : undefined }}
                  >
                    {f(x)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!placed && (
        <Pane title="Reason for selection">
          <Input
            label={
              chosen === lowest
                ? 'Reason (optional)'
                : `${chosen.q.supplier} costs ${inr(chosen.total - lowest.total)} more than the lowest total. Say why it is the better choice.`
            }
            type="long"
            value={why}
            error={err}
            onChange={(v) => {
              setWhy(v);
              setErr('');
            }}
          />
          {approved.length > 0 && (
            <Input
              label="Approved request this order fulfils (optional)"
              value={request}
              pairs={approved.map((r) => [r._id, `${r.no}, ${r.material}`])}
              onChange={setRequest}
            />
          )}
        </Pane>
      )}
    </>
  );
}
type Match = {
  invoice: { no: string; qty: number; amount: number };
  order: { id: string; no: string; qty: number; unit: string; amount: number };
  receipt: { accepted: number; alreadyBilled: number };
  payable: { qty: number; amount: number };
  checks: { quantity: boolean; rate: boolean };
};
export function InvoiceMatch() {
  const { id } = useParams();
  const all = useRows('supplierInvoices');
  const v = id
    ? all.find((x) => x._id === id)
    : (all.find((x) => ['Mismatch', 'Waiting'].includes(x.status)) ?? all[0]);
  const { data: m, error } = useGet<Match>(v && `/supplier-invoices/${v._id}/match`);
  if (!v)
    return (
      <Nothing
        title={id ? 'This invoice was not found' : 'No supplier invoices yet'}
        note="Invoices show here when suppliers send them."
      />
    );
  const open = ['Mismatch', 'Waiting'].includes(v.status);
  const box = (t: string, no: string, n: number, u: string, amount: number, bad = false) => (
    <div className="pane pad">
      <div className="row between">
        <h2>{t}</h2>
        <span className="muted">{no}</span>
      </div>
      <div style={{ fontSize: 38, fontWeight: 680, fontStretch: '110%', color: bad ? 'var(--red)' : undefined }}>
        {num(n)}
      </div>
      <p>
        {m!.order.unit} {u}
      </p>
      <KV
        items={[
          ['Each, with GST', n ? inr(amount / n, 2) : 'None'],
          ['Total', inr(amount)],
        ]}
      />
    </div>
  );
  return (
    <>
      <Head title={`Match invoice ${v.no}`} sub={`${v.supplier}, against ${v.order}${v.grn ? ` and ${v.grn}` : ''}`}>
        <Chip>{v.status}</Chip>
        <Actions e="supplierInvoices" r={v} />
      </Head>
      {!m ? (
        <p className="muted">{error ?? 'Loading'}</p>
      ) : (
        <>
          {open && !m.checks.quantity && (
            <p className="note">
              <b>
                The invoice bills {num(m.invoice.qty)} {m.order.unit}, but only {num(m.payable.qty)} can be paid.
              </b>{' '}
              {m.receipt.accepted
                ? `Approving pays ${inr(m.payable.amount)}. You can also return the invoice.`
                : 'Record the goods receipt first.'}
            </p>
          )}
          <div className="split" style={{ gap: 0 }}>
            {box('Purchase order', m.order.no, m.order.qty, 'ordered', m.order.amount)}
            {box(
              'Can be paid',
              v.grn ?? 'All receipts',
              m.payable.qty,
              `of ${num(m.receipt.accepted)} accepted`,
              m.payable.amount,
            )}
            {box(
              'Supplier invoice',
              m.invoice.no,
              m.invoice.qty,
              'billed',
              m.invoice.amount,
              open && !m.checks.quantity,
            )}
          </div>
          <div className="split">
            <Pane flush className="wide" title="Checks">
              <Table
                head={['Check', 'Result']}
                rows={[
                  [
                    'Billed quantity is received and not billed before',
                    <Chip tone={m.checks.quantity ? 'g' : 'x'}>{m.checks.quantity ? 'Matches' : 'Too high'}</Chip>,
                  ],
                  [
                    'Rate is not above the order',
                    <Chip tone={m.checks.rate ? 'g' : 'x'}>{m.checks.rate ? 'Matches' : 'Too high'}</Chip>,
                  ],
                ]}
              />
            </Pane>
            <Files e="supplierInvoices" id={v._id} />
          </div>
        </>
      )}
      <Pane title="Other invoices">
        {all
          .filter((x) => x !== v)
          .slice(0, 12)
          .map((x) => (
            <div key={x._id} className="kv">
              <Link className="link" to={screenPath('E116', x._id)}>
                {x.no}, {x.supplier}
              </Link>
              <Chip>{x.status}</Chip>
            </div>
          ))}
      </Pane>
    </>
  );
}
/** Records a delivery. The server updates stock, the order and the project cost together. */
export function ReceiveGoods({
  order,
  onDone,
  onCancel,
}: {
  order?: Rec;
  onDone: (r?: Rec) => void;
  onCancel: () => void;
}) {
  const orders = useRowsSoon('orders').filter((o) => !['Received', 'Declined'].includes(o.status)),
    stores = useRowsSoon('stores'),
    materials = useRowsSoon('materials');
  const [v, set] = useState<Record<string, any>>({ orderId: order?._id ?? '', rejected: 0, date: TODAY });
  const [err, setErr] = useState<Record<string, string>>({});
  const o = order ?? orders.find((x) => x._id === v.orderId);
  const f = (k: string) => ({ value: v[k], error: err[k], onChange: (x: any) => set({ ...v, [k]: x }) });
  const save = async () => {
    const bad: Record<string, string> = {};
    if (!v.orderId) bad.orderId = 'Choose the order';
    if (!v.storeId) bad.storeId = 'Choose the store';
    if (!v.vehicle?.trim()) bad.vehicle = 'Enter the vehicle number';
    if (v.accepted === undefined || v.accepted === '') bad.accepted = 'Enter the count';
    if (+v.rejected > 0 && !v.reason?.trim()) bad.reason = 'Say why some were rejected';
    setErr(bad);
    if (Object.keys(bad).length) return;
    try {
      const r = await api('POST', '/goods-receipts', {
        ...v,
        accepted: +v.accepted,
        rejected: +v.rejected || 0,
        materialId: v.materialId || undefined,
      });
      refresh();
      toast(`${r.no ?? 'Goods receipt'} saved. Stock is updated.`);
      onDone();
    } catch (x) {
      const fields = (x as ApiError).fields ?? {};
      if (Object.keys(fields).length) setErr(fields);
      else throw x;
    }
  };
  return (
    <div className="col">
      <div className="grid">
        {!order && (
          <Input label="Purchase order" pairs={orders.map((x) => [x._id, `${x.no}, ${x.item}`])} {...f('orderId')} />
        )}
        <Input label="Store" pairs={stores.map((x) => [x._id, x.name])} {...f('storeId')} />
        <Input
          label={`Accepted${o ? `, ${o.unit}` : ''}`}
          type="number"
          hint={o ? `${num(o.qty - o.received)} of ${num(o.qty)} still expected` : undefined}
          {...f('accepted')}
        />
        <Input label="Rejected" type="number" {...f('rejected')} />
        <Input label="Vehicle number" {...f('vehicle')} />
        <Input label="Date" type="date" {...f('date')} />
        {+v.rejected > 0 && <Input label="Why rejected" {...f('reason')} />}
        <Input
          label="Material (only if the name differs)"
          pairs={materials.map((x) => [x._id, x.name])}
          {...f('materialId')}
        />
      </div>
      <div className="row">
        <Btn kind="primary" onClick={save}>
          Save receipt
        </Btn>
        <Btn onClick={onCancel}>Cancel</Btn>
      </div>
    </div>
  );
}
export function ReceiveButton({ r }: { r: Rec }) {
  const [on, set] = useState(false);
  if (['Received', 'Declined'].includes(r.status) || !allowed('goodsReceipt', 'create')) return null;
  return (
    <>
      <Btn onClick={() => set(true)}>Receive goods</Btn>
      {on && (
        <Dialog drawer title={`Receive ${r.no}`} onClose={() => set(false)}>
          <ReceiveGoods order={r} onDone={() => set(false)} onCancel={() => set(false)} />
        </Dialog>
      )}
    </>
  );
}
/** Stock and budget for a purchase request, checked by the server. */
export function RequestChecks({ r }: { r: Rec }) {
  const { data: d } = useGet<{
    stock: { available: number; stillToBuy: number };
    budget: { budget: number; committed: number; left: number; fits: boolean } | null;
  }>(`/requisitions/${r._id}/checks`);
  if (!d) return null;
  return (
    <Pane title="Checks before approval">
      <KV
        items={[
          ['Free in stock', `${num(d.stock.available)} ${r.unit}`],
          ['Still to buy', `${num(d.stock.stillToBuy)} ${r.unit}`],
          [
            'Budget left',
            d.budget ? (
              <span style={{ color: d.budget.fits ? undefined : 'var(--red)' }}>{inr(d.budget.left)}</span>
            ) : (
              'No budget for this project and cost code'
            ),
          ],
          ...(d.budget
            ? ([
                ['This request', d.budget.fits ? 'Fits the budget' : `${inr(r.amount - d.budget.left)} over budget`],
              ] as [string, string][])
            : []),
        ]}
      />
    </Pane>
  );
}
export function RecordPayment({ r }: { r: Rec }) {
  const [on, set] = useState(false);
  const left = r.amount - r.received;
  const [amount, setAmount] = useState<number | ''>(left);
  const [date, setDate] = useState(TODAY);
  if (r.status === 'Paid' || !allowed('payments', 'create')) return null;
  return (
    <>
      <Btn
        onClick={() => {
          setAmount(left);
          set(true);
        }}
      >
        Record part payment
      </Btn>
      {on && (
        <Dialog title={`Payment for ${r.no}`} onClose={() => set(false)}>
          <div className="grid">
            <Input
              label="Amount received, ₹"
              type="number"
              value={amount}
              onChange={setAmount}
              hint={`${inr(left)} is still open`}
            />
            <Input label="Date" type="date" value={date} onChange={setDate} />
          </div>
          <div className="row">
            <Btn
              kind="primary"
              onClick={async () => {
                const x = await api('POST', `/client-invoices/${r._id}/payments`, { amount: +amount, date });
                refresh();
                set(false);
                toast(`Receipt ${x.voucher} posted`);
              }}
            >
              Record payment
            </Btn>
            <Btn onClick={() => set(false)}>Cancel</Btn>
          </div>
        </Dialog>
      )}
    </>
  );
}
export function ConvertLead({ r }: { r: Rec }) {
  const [on, set] = useState(false);
  const [name, setName] = useState(r.name);
  const [phone, setPhone] = useState('');
  const nav = useNavigate();
  if (r.status !== 'Won' || !can('clients', 'create')) return null;
  return (
    <>
      <Btn kind="primary" onClick={() => set(true)}>
        Make client
      </Btn>
      {on && (
        <Dialog title="Make a client from this lead" onClose={() => set(false)}>
          <div className="grid">
            <Input label="Client name" value={name} onChange={setName} />
            <Input label="Phone" type="tel" value={phone} onChange={setPhone} />
          </div>
          <div className="row">
            <Btn
              kind="primary"
              onClick={async () => {
                const c = put('clients', await api('POST', `/leads/${r._id}/convert`, { clientName: name, phone }));
                toast(`${c.name} added`);
                nav(screenPath('E26', c._id));
              }}
            >
              Add client
            </Btn>
            <Btn onClick={() => set(false)}>Cancel</Btn>
          </div>
        </Dialog>
      )}
    </>
  );
}
/** Connects a contractor or supplier record to the login that business already uses. */
const connect = (type: 'contractors' | 'suppliers') =>
  function Connect({ r }: { r: Rec }) {
    const [on, set] = useState(false);
    const [id, setId] = useState('');
    if (!can(type, 'edit')) return null;
    const one = type.slice(0, -1);
    return (
      <>
        <Btn onClick={() => set(true)}>Portal access</Btn>
        {on && (
          <Dialog title={`Portal access for ${r.name}`} onClose={() => set(false)}>
            <p>
              The {one} registers once on the {one} portal. Enter the mobile number or email they registered with, and
              they will see their orders with you.
            </p>
            <Input label="Their mobile number or email" value={id} onChange={setId} />
            <div className="row wrap">
              <Btn
                kind="primary"
                onClick={async () => {
                  const x = await api('POST', `/${type}/${r._id}/login`, { identifier: id });
                  toast(`Connected to ${x.business}`);
                  set(false);
                  refresh();
                }}
              >
                Connect
              </Btn>
              <Btn
                kind="danger"
                onClick={async () => {
                  await api('DELETE', `/${type}/${r._id}/login`);
                  toast('Portal access removed');
                  set(false);
                  refresh();
                }}
              >
                Remove access
              </Btn>
            </div>
          </Dialog>
        )}
      </>
    );
  };
export const ConnectContractor = connect('contractors');
export const ConnectSupplier = connect('suppliers');
export function InviteClient({ r }: { r: Rec }) {
  const [on, set] = useState(false);
  const [v, setV] = useState({ name: r.contact, email: '' });
  if (!allowed('admin', 'create')) return null;
  return (
    <>
      <Btn onClick={() => set(true)}>Invite to portal</Btn>
      {on && (
        <Dialog title={`Invite ${r.name}`} onClose={() => set(false)}>
          <p>They will see only their own projects, drawings, documents and invoices.</p>
          <div className="grid">
            <Input label="Name" value={v.name} onChange={(name) => setV({ ...v, name })} />
            <Input label="Email" type="email" value={v.email} onChange={(email) => setV({ ...v, email })} />
          </div>
          <div className="row">
            <Btn
              kind="primary"
              onClick={async () => {
                await api('POST', '/users/invite', { ...v, clientId: r._id });
                toast(`${v.name} was invited`);
                set(false);
                refresh();
              }}
            >
              Send invitation
            </Btn>
            <Btn onClick={() => set(false)}>Cancel</Btn>
          </div>
        </Dialog>
      )}
    </>
  );
}
export const ClientMessages = ({ r }: { r: Rec }) =>
  can('messages', 'view') ? (
    <Pane title="Messages">
      <Thread client={r} />
    </Pane>
  ) : null;
