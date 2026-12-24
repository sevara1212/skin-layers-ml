import { useCallback, useEffect, useRef, useState } from 'react';
import Nav, { type Tab } from './components/Nav';
import HomeView from './views/HomeView';
import ScanView, { type ScanStage } from './views/ScanView';
import LearnView from './views/LearnView';
import ReportView from './views/ReportView';
import ResearchView from './views/ResearchView';
import { detectFaceLandmarks } from './lib/faceMesh';
import { capImage, loadImage, sleep } from './lib/image';
import { REGIONS, buildShapes, hashSeed, type Pt, type RegionId, type ShapeMap } from './lib/regions';
import {
  computeZoneStats,
  loadHistory,
  saveHistory,
  skinProfile,
  type History,
  type ZoneStats,
} from './lib/personalization';
import type { FullFaceResult } from './lib/fullFace';

// The backend runs locally by default. A hosted build must name its own with
// VITE_API_URL; without one it never calls out to the visitor's localhost.
const isLocal = ['localhost', '127.0.0.1'].includes(window.location.hostname);
const API_URL: string | undefined = import.meta.env.VITE_API_URL ?? (isLocal ? 'http://localhost:8000' : undefined);
/** Say what really happens to a photo in this build. */
const PHOTO_NOTE = !API_URL
  ? 'Your photo stays in your browser.'
  : /\/\/(localhost|127\.0\.0\.1)\b/.test(API_URL)
    ? 'Your photo stays on this computer.'
    : 'Your photo is sent to our server to work out your scores.';

export default function App() {
  const [tab, setTab] = useState<Tab>('home');

  const [stage, setStage] = useState<ScanStage>('idle');
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [shapes, setShapes] = useState<ShapeMap | null>(null);
  const [landmarks, setLandmarks] = useState<Pt[]>([]);
  const [zoneStats, setZoneStats] = useState<ZoneStats | null>(null);
  const [selected, setSelected] = useState<RegionId | null>(null);
  const [seed, setSeed] = useState(0);
  const [variants, setVariants] = useState<Record<string, number>>({});
  const [revealAt, setRevealAt] = useState(0);
  const [error, setError] = useState('');
  const [history, setHistory] = useState<History>(() => loadHistory());
  const [fullFace, setFullFace] = useState<FullFaceResult | null>(null);
  const [fullFacePending, setFullFacePending] = useState(false);
  const [fullFaceError, setFullFaceError] = useState('');

  // each tab is its own page, so it opens from the top
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [tab]);

  useEffect(() => {
    saveHistory(history);
  }, [history]);

  /** Sends the photo to the local ML backend for the full-face reading.
   * Runs alongside the on-device pipeline; failure is soft (report hidden). */
  const readingNo = useRef(0);
  const runFullFace = useCallback(async (url: string) => {
    // a slow answer for an earlier photo must not land on this one
    const mine = ++readingNo.current;
    setFullFace(null);
    setFullFacePending(true);
    setFullFaceError('');
    try {
      if (!API_URL) throw new Error('no backend configured');
      const blob = await (await fetch(url)).blob();
      const form = new FormData();
      form.append('image', blob, 'photo.jpg');
      const res = await fetch(`${API_URL}/scan`, { method: 'POST', body: form });
      if (!res.ok) throw new Error(`scan failed: ${res.status}`);
      const data = await res.json();
      const row = data.zone_results?.[0];
      if (!row) throw new Error('no result row');
      if (mine !== readingNo.current) return;
      setFullFace({
        scanId: data.id,
        skinType: row.predicted_label,
        confidence: row.confidence,
        probabilities: {
          combination: row.prob_combination ?? 0,
          dry: row.prob_dry ?? 0,
          normal: row.prob_normal ?? 0,
          oily: row.prob_oily ?? 0,
        },
        attributes: {
          acne_severity: row.acne_severity ?? 0,
          excessive_oil: row.excessive_oil ?? 0,
          redness: row.redness ?? 0,
          dark_circles: row.dark_circles ?? 0,
          dehydration: row.dehydration ?? 0,
        },
      });
    } catch {
      if (mine !== readingNo.current) return;
      setFullFace(null);
      setFullFaceError('We couldn’t get your scores this time. You can still read about each part of your face below.');
    } finally {
      if (mine === readingNo.current) setFullFacePending(false);
    }
  }, []);

  const analyze = useCallback(async (url: string, seedStr: string) => {
    setSelected(null);
    setError('');
    setShapes(null);
    setFullFace(null);
    void runFullFace(url);
    try {
      const img = await loadImage(url);
      setImage(img);
      setStage('analyzing');
      const t0 = performance.now();

      const display = await capImage(img, 1400);
      const lm = await detectFaceLandmarks(display);
      if (!lm) {
        setStage('error');
        setError('We couldn’t find a face in that photo. Try one where you’re facing the camera in good light.');
        return;
      }
      const w = display.width;
      const h = display.height;
      const pts: Pt[] = lm.map((p) => ({ x: p.x * w, y: p.y * h }));
      const s = buildShapes(lm, w, h);
      const stats = computeZoneStats(s);

      await sleep(Math.max(0, 1700 - (performance.now() - t0)));

      setImage(display);
      setLandmarks(pts);
      setShapes(s);
      setZoneStats(stats);
      const sd = hashSeed(seedStr);
      setSeed(sd);
      const v: Record<string, number> = {};
      for (const r of REGIONS) v[r.id] = hashSeed(sd + r.id) % r.variants.length;
      setVariants(v);
      setRevealAt(performance.now());
      setStage('results');

      const profile = skinProfile(
        REGIONS.map((r) => r.variants[v[r.id]].topic),
      );
      const record = {
        id: (hashSeed(String(sd)) % 0xffff).toString(16).toUpperCase().padStart(4, '0'),
        date: Date.now(),
        seed: sd,
        share: stats.share,
        profile,
      };
      setHistory((h) => ({ ...h, scans: [...h.scans, record].slice(-8) }));
    } catch (e) {
      setStage('error');
      setError(
        e instanceof Error && e.message === 'IMAGE_LOAD'
          ? 'We couldn’t open that file. Try a JPG or PNG.'
          : 'The scanner didn’t load. Refresh the page and try again.',
      );
    }
  }, []);

  // The scores arrive on their own time; keep them with the scan they belong to
  useEffect(() => {
    if (stage !== 'results' || !fullFace) return;
    setHistory((h) => {
      const last = h.scans[h.scans.length - 1];
      if (!last || last.attributes) return h;
      const scored = { ...last, attributes: fullFace.attributes, skinType: fullFace.skinType };
      return { ...h, scans: [...h.scans.slice(0, -1), scored] };
    });
  }, [stage, fullFace]);

  const handleFile = useCallback(
    (file: File) => {
      analyze(URL.createObjectURL(file), `${file.name}:${file.size}:${file.lastModified}`);
    },
    [analyze],
  );

  const handleSample = useCallback(() => {
    analyze('/sample.jpg', `sample-portrait:${Date.now()}`);
  }, [analyze]);

  const handleSelect = useCallback((id: RegionId | null) => {
    setSelected(id);
    if (id) setHistory((h) => ({ ...h, zonesTotal: h.zonesTotal + 1 }));
  }, []);

  const rescan = useCallback(() => {
    if (!selected) return;
    const def = REGIONS.find((r) => r.id === selected)!;
    setVariants((v) => ({ ...v, [selected]: ((v[selected] ?? 0) + 1) % def.variants.length }));
  }, [selected]);

  const logFollowUp = useCallback((q: string) => {
    setHistory((h) => ({ ...h, asked: { ...h.asked, [q]: (h.asked[q] ?? 0) + 1 } }));
  }, []);

  const logTerm = useCallback((t: string) => {
    setHistory((h) => ({ ...h, terms: { ...h.terms, [t]: (h.terms[t] ?? 0) + 1 } }));
  }, []);

  const logRead = useCallback((id: string) => {
    setHistory((h) => ({ ...h, reads: { ...h.reads, [id]: (h.reads[id] ?? 0) + 1 } }));
  }, []);

  return (
    <div className="app" data-tab={tab}>
      <Nav tab={tab} onTab={setTab} />

      <main>
        {tab === 'home' && <HomeView onGoScan={() => setTab('scan')} />}

        {tab === 'scan' && (
          <ScanView
            stage={stage}
            image={image}
            shapes={shapes}
            landmarks={landmarks}
            zoneStats={zoneStats}
            seed={seed}
            variants={variants}
            selected={selected}
            revealAt={revealAt}
            error={error}
            fullFace={fullFace}
            fullFacePending={fullFacePending}
            fullFaceError={fullFaceError}
            onFile={handleFile}
            onSample={handleSample}
            onReset={() => setStage('idle')}
            onSelect={handleSelect}
            onRegenerate={rescan}
            onAskFollowUp={logFollowUp}
            onTermLookup={logTerm}
            onGoLearn={() => setTab('learn')}
          />
        )}

        {tab === 'learn' && <LearnView onRead={logRead} />}

        {tab === 'research' && <ResearchView />}

        {tab === 'report' && (
          <ReportView history={history} onGoScan={() => setTab('scan')} />
        )}
      </main>

      <footer>
        Skin Layers is for learning and isn’t medical advice. {PHOTO_NOTE}
      </footer>
    </div>
  );
}
