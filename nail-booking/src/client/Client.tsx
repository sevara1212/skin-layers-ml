import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { Booking, Day, Me, Service } from '../../shared/types.ts';
import { DAY, MIN, addDays, dayOf, minutesOf, timeOf } from '../../shared/time.ts';
import { T, dur, itemNames, lang, loc, locCat, longDay, money, monthShort, shortDay, spansText, weekShort } from '../i18n/index.ts';
import { get, post } from '../api.ts';
import { askPhone, askWrite, openUrl, tap, tg } from '../tg.ts';
import { AskSheet, Failed, Icon, LangSwitch, MainAction, PaintedNail, Row, Screen, Skeleton, Star, toast, useAction, useLoad, type Ask } from '../ui.tsx';

type View = { at: 'home' } | { at: 'time'; from?: string; want?: string } | { at: 'move'; b: Booking } | { at: 'checkout'; b: Booking } | { at: 'booking'; b: Booking; fresh?: 'booked' | 'moved' };
const ms = (s: string) => Date.parse(s);

export function Client({ me, reload, toMaster }: { me: Me; reload: () => Promise<void>; toMaster?: () => void }) {
  const off = me.profile.tz_offset_min;
  const [cart, setCart] = useState<number[]>([]);
  const [view, setView] = useState<View>({ at: 'home' });
  const chosen = cart.map((id) => me.services.find((s) => s.id === id)).filter((s): s is Service => !!s);

  const repeat = (b: Booking) => {
    const ids = b.items.map((i) => i.id).filter((id) => me.services.some((s) => s.id === id));
    if (!ids.length) return setView({ at: 'home' });
    setCart(ids);
    const visit = dayOf(ms(b.starts_at), off);
    setView(b.status === 'completed' ? { at: 'time', from: addDays(visit, 18), want: addDays(visit, 21) } : { at: 'time' });
  };
  // Buttons in bot messages open the app at the right place.
  useEffect(() => {
    const q = new URLSearchParams(location.search), id = q.get('r') ?? q.get('again') ?? q.get('paid');
    if (!id) return;
    history.replaceState(null, '', location.pathname + location.hash);
    get<Booking>('/bookings/' + id).then((b) => {
      if (q.has('again')) repeat(b);
      else if (q.has('r')) setView(b.can_move ? { at: 'move', b } : { at: 'booking', b });
      else setView(b.status === 'held' ? { at: 'checkout', b } : { at: 'booking', b, fresh: b.status === 'confirmed' ? 'booked' : undefined });
    }).catch(() => {});
  }, []);

  const home = () => { setCart([]); setView({ at: 'home' }); reload(); };
  switch (view.at) {
    case 'time': return <Time key="t" me={me} query={`services=${cart.join(',')}`} from={view.from} want={view.want} summary={chosen} back={() => setView({ at: 'home' })}
      pick={async (s) => setView({ at: 'checkout', b: await post<Booking>('/hold', { services: cart, starts_at: s }) })} />;
    case 'move': return <Time key="m" me={me} query={`booking=${view.b.id}`} moving={view.b} back={() => setView({ at: 'booking', b: view.b })}
      pick={async (s) => { const b = await post<Booking>(`/bookings/${view.b.id}/move`, { starts_at: s }); setView({ at: 'booking', b, fresh: 'moved' }); }} />;
    case 'checkout': return <Checkout me={me} b={view.b} done={(b) => { setCart([]); setView({ at: 'booking', b, fresh: 'booked' }); reload(); }}
      back={() => { post(`/bookings/${view.b.id}/release`).catch(() => {}); setView(cart.length ? { at: 'time' } : { at: 'home' }); }} />;
    case 'booking': return <BookingPage key={view.b.id + view.fresh} me={me} b={view.b} fresh={view.fresh} home={home} move={(b) => setView({ at: 'move', b })} repeat={repeat} />;
    default: return <Home me={me} cart={cart} chosen={chosen} setCart={setCart} next={() => setView({ at: 'time' })} open={(b) => setView({ at: 'booking', b })} repeat={repeat} toMaster={toMaster} />;
  }
}

function Home({ me, cart, chosen, setCart, next, open, repeat, toMaster }: { me: Me; cart: number[]; chosen: Service[]; setCart: (c: number[]) => void; next: () => void; open: (b: Booking) => void; repeat: (b: Booking) => void; toMaster?: () => void }) {
  const p = me.profile, off = p.tz_offset_min;
  const groups = useMemo(() => { const g = new Map<string, Service[]>(); for (const s of me.services) { const k = locCat(s) || T.other; g.set(k, [...(g.get(k) ?? []), s]); } return [...g]; }, [me.services, lang]);
  const live = me.bookings.filter((b) => (b.status === 'confirmed' && ms(b.ends_at) > Date.now()) || (b.status === 'cancelled' && b.cancelled_by === 'master' && b.can_move && ms(b.starts_at) > Date.now())).reverse();
  const last = me.bookings.find((b) => b.status === 'completed');
  const toggle = (id: number) => { tap(); setCart(cart.includes(id) ? cart.filter((x) => x !== id) : [...cart, id]); };
  const menu = useRef<HTMLElement>(null);
  const total = chosen.reduce((n, s) => n + s.price, 0), len = chosen.reduce((n, s) => n + s.duration_min, 0);

  return (
    <main class="home has-bar">
      <Gallery photos={p.photos} />
      <div class="panel">
        {toMaster && <button class="chip corner" onClick={toMaster}>{T.as_master}</button>}
        <h1>{loc(p)}</h1>
        <p class="rating"><span class="muted">{T.role}</span>{p.rating && <><Star /><b>{p.rating.toFixed(1).replace('.', ',')}</b>{!!p.reviews_count && <span class="muted">{T.reviews(p.reviews_count)}</span>}</>}</p>
        {p.bio && <p class="muted">{p.bio}</p>}
        {p.map_url && <div class="card rows place"><Row icon="pin" onClick={() => openUrl(p.map_url)}>{p.address || T.directions}<small class="muted">{mapText(p.map_url)}</small></Row></div>}

        {live.length > 0 && <section><h2>{live.length > 1 ? T.your_bookings : T.your_booking}</h2>
          {live.map((b) => <button key={b.id} class="card booking" onClick={() => open(b)}>
            <DateTile day={dayOf(ms(b.starts_at), off)} />
            <span><b>{b.status === 'cancelled' ? T.st_cancelled : timeOf(ms(b.starts_at), off)}</b><span class="muted">{itemNames(b)}</span></span><Icon n="right" s={18} /></button>)}
        </section>}
        {!live.length && last && <button class="card booking" onClick={() => repeat(last)}><span class="dot"><Icon n="move" s={20} /></span><span><b>{T.again}</b><span class="muted">{itemNames(last)}</span></span><Icon n="right" s={18} /></button>}

        {groups.map(([cat, list], i) => (
          <section key={cat} ref={i ? undefined : menu}><h2>{cat}</h2><div class="card menu">
            {list.map((s) => { const on = cart.includes(s.id); return (
              <button key={s.id} class={'service' + (on ? ' on' : '')} aria-pressed={on} onClick={() => toggle(s.id)}>
                <span><b>{loc(s)}</b><span><span class="price">{money(s.price)}</span><span class="muted">{dur(s.duration_min)}</span></span></span>
                <span class="round add" aria-label={on ? T.remove : T.add}><Icon n={on ? 'check' : 'plus'} /></span>
              </button>); })}</div>
          </section>
        ))}

        <section><h2>{T.hours}</h2>
          <dl class="hours">{me.week.map((d, i) => <div key={d.day} class={i ? '' : 'now'}><dt><i class={d.spans.length ? '' : 'off'} />{i === 0 ? T.today : i === 1 ? T.tomorrow : <>{weekdayName(d.day)}<span class="muted">{shortDay(d.day)}</span></>}</dt><dd>{d.spans.length ? d.spans.map((x) => <span key={x[0]}>{spansText([x])}</span>) : T.day_off}</dd></div>)}</dl>
        </section>
        {p.instagram && <div class="card rows"><Row icon="insta" onClick={() => openUrl('https://instagram.com/' + p.instagram)}>{p.instagram}<small class="muted">Instagram</small></Row></div>}
      </div>
      <div class="bar split">{chosen.length ? <><span><b>{money(total)}</b><span class="muted">{T.n_services(chosen.length)}, {dur(len)}</span></span><button class="btn" onClick={next}>{T.next}</button></>
        : <><span class="muted">{T.n_services(me.services.length)}</span><button class="btn" onClick={() => menu.current?.scrollIntoView({ behavior: 'smooth' })}>{T.book_now}</button></>}</div>
    </main>
  );
}
/** Swipeable photos with a counter, the way a salon page on Fresha opens. */
function Gallery({ photos }: { photos: string[] }) {
  const [i, set] = useState(0);
  return (
    <div class="cover">
      <div class="reel" tabIndex={0} onScroll={(e) => { const x = e.currentTarget; set(Math.round(x.scrollLeft / x.clientWidth)); }}>{photos.map((src, k) => <img key={src} src={src} alt={T.photo(k + 1, photos.length)} loading={k ? 'lazy' : 'eager'} />)}</div>
      <LangSwitch />
      {photos.length > 1 && <span class="counter" aria-hidden="true">{i + 1}/{photos.length}</span>}
    </div>
  );
}
const mapText = (url: string) => (/yandex/i.test(url) ? T.on_yandex : T.on_map);
export const weekdayName = (d: string) => { const s = longDay(d).split(', ')[1]; return s[0].toUpperCase() + s.slice(1); };
export const DateTile = ({ day }: { day: string }) => <span class="datetile"><span>{weekShort(day)}</span><b>{Number(day.slice(8))}</b><span>{monthShort(day)}</span></span>;

function Time({ me, query, from, want, summary, moving, back, pick }: { me: Me; query: string; from?: string; want?: string; summary?: Service[]; moving?: Booking; back: () => void; pick: (s: string) => Promise<void> }) {
  const off = me.profile.tz_offset_min;
  // Polls, so time she closes disappears while the client is looking at it.
  const { data, error, reload } = useLoad(() => get<Day[]>(`/days?${query}${from ? '&from=' + from : ''}`), [query, from], 15_000);
  const [sel, setSel] = useState<string | null>(null), [busy, go] = useAction(), [picked, setPicked] = useState('');
  const strip = useRef<HTMLDivElement>(null);
  const day = data?.find((d) => d.day === sel) ?? data?.find((d) => d.day >= (want ?? '') && d.slots.length) ?? data?.find((d) => d.slots.length);
  useEffect(() => { strip.current?.querySelector<HTMLElement>('[aria-pressed=true]')?.scrollIntoView({ inline: 'center', block: 'nearest' }); }, [!!data]);
  const parts = [[T.morning, 0, 720], [T.afternoon, 720, 1020], [T.evening, 1020, 1441]] as const;
  const choose = async (s: string) => { tap(); setPicked(s); if (!await go(() => pick(s))) { setPicked(''); reload(); } };

  return (
    <Screen title={moving ? T.move_time : T.pick_time} back={back}>
      <p class="muted under">{moving ? itemNames(moving) : summary!.map(loc).join(' + ')}, {dur((moving?.items ?? summary!).reduce((n, i) => n + i.duration_min, 0))}</p>
      {error && !data ? <Failed e={error} retry={reload} /> : !data ? <Skeleton n={4} /> : !day ? <div class="empty"><p>{T.no_slots_all}</p></div> : <>
        <div class="strip" ref={strip}>{data.map((d) => (
          <button key={d.day} class="day" aria-pressed={d.day === day.day} disabled={!d.slots.length} aria-label={longDay(d.day)} onClick={() => { tap(); setSel(d.day); }}>
            <span>{weekShort(d.day)}</span><b>{Number(d.day.slice(8))}</b><span>{monthShort(d.day)}</span></button>))}</div>
        {!day.slots.length && <div class="empty"><p>{T.no_slots_day}</p></div>}
        {parts.map(([name, a, z]) => { const list = day.slots.filter((s) => { const m = minutesOf(ms(s), off); return m >= a && m < z; }); return list.length > 0 && (
          <section key={name}><h2>{name}</h2><div class="slots">{list.map((s) => <button key={s} class="slot" disabled={busy} aria-pressed={picked === s} onClick={() => choose(s)}>{timeOf(ms(s), off)}</button>)}</div></section>); })}
      </>}
    </Screen>
  );
}

function useCountdown(until: string | null) {
  const [now, set] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => set(Date.now()), 1000); return () => clearInterval(t); }, []);
  const left = Math.max(0, Math.round((ms(until ?? '') - now) / 1000)) || 0;
  return { left, text: `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` };
}

function Checkout({ me, b: first, back, done }: { me: Me; b: Booking; back: () => void; done: (b: Booking) => void }) {
  const [b, setB] = useState(first), [phone, setPhone] = useState(me.has_phone), [pay, setPay] = useState<{ payme: string | null; click: string | null } | null>(null);
  const [busy, go] = useAction(), p = me.profile, off = p.tz_offset_min, { left, text } = useCountdown(b.hold_expires_at);
  const cutoff = dur(p.cancel_cutoff_min), over = left === 0;

  const confirm = () => go(async () => {
    let contact = '';
    if (!phone) {
      const c = await askPhone();
      if (c === null) return toast(T.errors.need_phone, true);
      contact = c;
      // No signed answer: Telegram delivers the contact to the bot chat, so wait for it there.
      if (!contact && tg && !__DEMO__) for (let i = 0; i < 6 && !(await get<Me>('/me')).has_phone; i++) await new Promise((r) => setTimeout(r, 700));
      setPhone(true);
    }
    if (tg && !me.can_message) await askWrite();
    try {
      const r = await post<{ booking: Booking; pay: typeof pay }>(`/bookings/${b.id}/confirm`, { contact });
      setB(r.booking);
      if (r.pay) setPay(r.pay); else done(r.booking);
    } catch (e: any) { if (e.code === 'need_phone') setPhone(false); throw e; }
  });
  const check = async () => { const x = await get<Booking>('/bookings/' + b.id); if (x.status === 'confirmed') done(x); else setB(x); };
  useEffect(() => { if (!pay) return; const f = () => { check().catch(() => {}); }; const t = setInterval(f, 3000); document.addEventListener('visibilitychange', f); return () => { clearInterval(t); document.removeEventListener('visibilitychange', f); }; }, [!!pay]);
  // Came back to a booking that is already waiting for money: fetch its payment links again.
  useEffect(() => { if (first.deposit_status === 'pending') confirm(); }, []);

  const s = ms(b.starts_at);
  return (
    <Screen title={pay ? T.pay_title(money(b.deposit_amount)) : T.checkout} back={back}>
      <p class={'hold' + (over ? ' over' : '')} role="timer"><Icon n="clock" s={18} />{over ? T.hold_over : T.hold(text)}</p>
      {pay && !over ? <div class="stack">
        {pay.payme && <button class="btn wide" onClick={() => openUrl(pay.payme!)}>{T.pay_with('Payme')}</button>}
        {pay.click && <button class="btn wide" onClick={() => openUrl(pay.click!)}>{T.pay_with('Click')}</button>}
        <p class="muted center">{T.pay_wait}</p>
        <button class="btn wide quiet" disabled={busy} onClick={() => go(check)}>{T.pay_check}</button>
      </div> : <>
        <div class="card summary">
          <p class="line"><Icon n="cal" />{longDay(dayOf(s, off))}</p>
          <p class="line"><Icon n="clock" />{timeOf(s, off)} – {timeOf(ms(b.ends_at), off)}</p>
          {p.address && <p class="line"><Icon n="pin" />{p.address}</p>}
          <hr />
          {b.items.map((i) => <p key={i.id} class="sumrow"><span>{loc(i)}<small class="muted">{dur(i.duration_min)}</small></span><span>{money(i.price)}</span></p>)}
          <hr />
          <p class="sumrow total"><span>{T.total}</span><span>{money(b.price)}</span></p>
          {b.deposit_amount > 0 && <><p class="sumrow muted"><span>{T.deposit}, {T.pay_now.toLowerCase()}</span><span>{money(b.deposit_amount)}</span></p><p class="sumrow muted"><span>{T.pay_later}</span><span>{money(Math.max(0, b.price - b.deposit_amount))}</span></p></>}
        </div>
        <p class="muted small">{b.deposit_amount > 0 ? T.cancel_rule_deposit(cutoff) : T.cancel_rule(cutoff)}{!phone && ' ' + T.phone_why}</p>
      </>}
      {over ? <MainAction text={T.pick_again} onClick={back} /> : !pay && <MainAction text={!phone ? T.share_phone : b.deposit_amount > 0 ? T.to_pay : T.book} busy={busy} onClick={confirm} />}
    </Screen>
  );
}

function BookingPage({ me, b: first, fresh, home, move, repeat }: { me: Me; b: Booking; fresh?: 'booked' | 'moved'; home: () => void; move: (b: Booking) => void; repeat: (b: Booking) => void }) {
  const [b, setB] = useState(first), [ask, setAsk] = useState<Ask | null>(null), [busy, go] = useAction(), [canMsg, setCanMsg] = useState(me.can_message);
  const p = me.profile, off = p.tz_offset_min, s = ms(b.starts_at), d = money(b.deposit_amount), paid = b.deposit_status === 'paid';
  const open = b.status === 'confirmed' && s > Date.now(), byMaster = b.status === 'cancelled' && b.cancelled_by === 'master';
  useEffect(() => { if (fresh && tg && !me.can_message) get<Me>('/me').then((m) => setCanMsg(m.can_message)).catch(() => {}); }, []);
  // The same rules as claim_24h and claim_1h in the database.
  const later = [s - DAY > Date.now() && s - DAY, s - 90 * MIN > Date.now() && s - 60 * MIN].filter((t): t is number => !!t);
  const money_note = ({ paid: T.deposit_paid, refund_due: T.refund_due, refunded: T.refunded, kept: T.deposit_kept } as Record<string, string>)[b.deposit_status];
  return (
    <Screen back={home}>
      {fresh ? <div class="success"><PaintedNail /><h1>{fresh === 'moved' ? T.moved : T.booked}</h1></div> : <span class={'pill ' + b.status}>{T[`st_${b.status}`]}</span>}
      <p class={'bigdate' + (b.status === 'cancelled' ? ' gone' : '') + (fresh ? ' center' : '')}>{shortDay(dayOf(s, off))}, {timeOf(s, off)}</p>
      <p class={'muted' + (fresh ? ' center' : '')}>{itemNames(b)}, {money(b.price)}{money_note && <><br />{money_note}{b.deposit_status !== 'refund_due' && `, ${d}`}</>}</p>
      {byMaster && <p>{b.deposit_status === 'awaiting_choice' ? T.master_cancelled : T.master_cancelled_free}</p>}
      {fresh && (canMsg || !tg ? <p class="muted center">{T.booked_note}{later.length > 0 && <><br />{T.remind_at}: {later.map((t) => `${shortDay(dayOf(t, off))}, ${timeOf(t, off)}`.replace(/ /g, '\u00a0')).join(lang === 'uz' ? ' va ' : ' и ')}</>}</p> : <p class="muted center">{T.booked_no_bot} <button class="link" onClick={async () => setCanMsg(await askWrite())}>{T.allow_bot}</button></p>)}
      <div class="card rows">
        {b.can_move && <Row icon="move" onClick={() => move(b)}>{byMaster ? T.pick_time : T.move}</Row>}
        {open && p.map_url && <Row icon="pin" onClick={() => openUrl(p.map_url)}>{p.address || T.directions}<small class="muted">{mapText(p.map_url)}</small></Row>}
        {b.deposit_status === 'awaiting_choice' && <Row icon="back" onClick={() => go(async () => setB(await post(`/bookings/${b.id}/refund`)))}>{T.refund}</Row>}
        {!open && !byMaster && <Row icon="move" onClick={() => repeat(b)}>{T.again}</Row>}
        {open && <Row icon="close" onClick={() => setAsk({ title: T.cancel_ask, text: paid ? (b.late ? T.cancel_ask_kept(d) : T.cancel_ask_refund(d)) : T.cancel_ask_free, yes: T.yes_cancel, no: T.keep, danger: true, run: async () => setB(await post(`/bookings/${b.id}/cancel`)) })}>{T.cancel}</Row>}
      </div>
      {open && !b.can_move && <p class="muted small">{T.late_move}</p>}
      {ask ? <AskSheet a={ask} onClose={() => setAsk(null)} /> : <MainAction text={fresh ? T.done : T.home} busy={busy} onClick={home} />}
    </Screen>
  );
}
