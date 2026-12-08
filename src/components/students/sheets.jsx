import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { wrapNoteLines } from '../../utils/notes.js';
import { splitDate, SUBJECTS } from '../../utils/studentForm.js';

/**
 * Admission sheets rendered over the scanned form images.
 * Expected assets (copied by parent): public/forms/page1.png, public/forms/page2.png
 * Class names (.sheet, .sheet-bg, .ink, .ink-cell, .ink-wrap, .ink-script, .photo-slot)
 * match the original app so its AdmissionSheet / ResultSheet can replace these 1:1.
 */
const FORM_ASSET_VER = '20260322m';
const asset = (file) => `${import.meta.env.BASE_URL}forms/${file}?v=${FORM_ASSET_VER}`;

const NOTE_LINES = [700, 723, 746, 769, 792, 815];

const GENERAL_INSTRUCTIONS = [
  'સંસ્થાએ નક્કી કરેલ તમામ પ્રકારની બધી જ ફી સત્રના પ્રારંભમાં જ ભરવાની રહેશે.',
  'ફી ભરતા સમયે ફી સ્લીપ લેવાનું ભૂલવું નહીં. સ્લીપ વગર ફી માન્ય ગણવામાં આવશે નહીં.',
  'અગાઉ જાણ કર્યા વગર સતત ગેરહાજર રહેનાર વિદ્યાર્થીનું નામ કમી કરવામાં આવશે તેમ જ કોઇપણ સામાજિક પ્રસંગે ત્રણ દિવસથી વધુ રજાઓ મળશે નહીં.',
  'ગેરહાજર દિવસ ના અભ્યાસની જવાબદારી વાલી શ્રી ની રહેશે.',
  'બાળકના હોમવર્ક રીપોટ માં દરરોજ સહી કરવા વિનંતી.',
  'જે દિવસે હોમવર્ક પૂર્ણક નહીં હોય તો class પર જ બેસીને પૂર્ણ કરવાનું રહેશે.',
  'હોમવર્ક Repots માં દરરોજ હોમવર્ક ની નોંધ લખવી.',
  'જયારે હોમવર્ક થયુ ન હોય ત્યારે Report માં વાલીશ્રી એ જરૂરી કારણ ની નોંધ લખવી.',
  'ઉપરના બધાજ નિયમો ને વાંચીને અહી સહી કરવી.',
  'WhatsApp Group માં મોકલવામાં આવેલ તમામ પ્રકારના massage ને ધ્યાનમાં લેવા.',
  'WhatsApp Group માં જોડાવા માટે Classes પર આવીને QR scan કરવું.',
];

/** Vertical centers of the printed blue number circles on page 2. */
const INSTRUCTION_CENTERS = [68, 90, 113, 156, 180, 204, 227, 249, 273, 296, 320];

const FEE_COLS = [
  { x: 100, w: 108 },
  { x: 216, w: 105 },
  { x: 330, w: 102 },
  { x: 440, w: 116 },
  { x: 566, w: 118 },
];
const FEE_ROWS = [
  { top: 807, h: 26 },
  { top: 835, h: 27 },
  { top: 863, h: 27 },
  { top: 891, h: 27 },
];
const MARK_ROWS = [
  { top: 385, h: 29 },
  { top: 415, h: 30 },
  { top: 446, h: 30 },
  { top: 477, h: 26 },
  { top: 504, h: 27 },
  { top: 532, h: 26 },
];
const MARK_COLS = {
  leftTotal: { x: 154, w: 112 },
  leftMarks: { x: 272, w: 88 },
  rightTotal: { x: 500, w: 110 },
  rightMarks: { x: 616, w: 86 },
};

function measureInkWidth(text, fontSize, script = false) {
  if (typeof document === 'undefined') return String(text).length * fontSize * 0.55;
  const canvas = measureInkWidth._c || (measureInkWidth._c = document.createElement('canvas'));
  const ctx = canvas.getContext('2d');
  if (!ctx) return String(text).length * fontSize * 0.55;
  ctx.font = script
    ? `400 ${fontSize}px "Great Vibes", "Segoe Script", cursive`
    : `600 ${fontSize}px "Noto Sans Gujarati", "Nirmala UI", "Segoe UI", sans-serif`;
  return ctx.measureText(String(text)).width;
}

/** Make sure the form fonts are loaded before anything measures text with them. */
export function preloadFormFonts() {
  if (typeof document === 'undefined' || !document.fonts?.load) return Promise.resolve();
  return Promise.all([
    document.fonts.load('600 15px "Noto Sans Gujarati"', 'Aa0\u0A85'),
    document.fonts.load('400 15px "Great Vibes"', 'Aa'),
  ]).catch(() => {});
}
preloadFormFonts();

/** Re-fit text once webfonts finish loading (first measure may have used a fallback font). */
function useFontsTick() {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let alive = true;
    preloadFormFonts().then(() => alive && setTick((t) => t + 1));
    return () => {
      alive = false;
    };
  }, []);
  return tick;
}

/** Shrink font until the single-line value fits (canvas measure — works for preview + PDF host). */
function useFitFontSize(value, width, baseSize, minSize = 9, script = false) {
  const ref = useRef(null);
  const fontsTick = useFontsTick();
  const fitted = useMemo(() => {
    const text = String(value || '').trim();
    if (!text || !width) return baseSize;
    let next = baseSize;
    while (next > minSize && measureInkWidth(text, next, script) > width - 1) {
      next = Math.max(minSize, next - 0.5);
    }
    return next;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, width, baseSize, minSize, script, fontsTick]);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.fontSize = `${fitted}px`;
  }, [fitted]);

  return { ref, fontSize: fitted };
}

function LineText({ x, y, w, children, size = 15, align = 'left', script = false }) {
  const value = String(children ?? '').trim();
  const { ref, fontSize } = useFitFontSize(value, w, size, script ? 11 : 9, script);
  if (!value) return null;
  return (
    <div
      ref={ref}
      className={script ? 'ink ink-script' : 'ink'}
      style={{ left: x, top: y - fontSize + 1, width: w, fontSize, textAlign: align }}
      title={value}
    >
      {value}
    </div>
  );
}

function CellText({ x, y, w, h, children, size = 13 }) {
  const value = String(children ?? '').trim();
  const { ref, fontSize } = useFitFontSize(value, Math.max(8, w - 4), size, 9, false);
  if (!value) return null;
  return (
    <div ref={ref} className="ink ink-cell" style={{ left: x, top: y, width: w, height: h, fontSize }} title={value}>
      {value}
    </div>
  );
}

const PHOTO_BOX = { left: 558, top: 216, width: 119, height: 132, radius: 14 };

/**
 * Admission-form photo slot.
 * Uses the image URL directly (works for blob:, data:, and Cloudinary https).
 * Canvas redraw was dropped — cross-origin Cloudinary URLs tainted the canvas
 * so edit-mode preview stayed empty even when the form thumbnail showed the photo.
 */
function FittedPhoto({ src }) {
  if (!src) return null;
  return (
    <img
      className="photo-slot"
      src={src}
      alt=""
      width={PHOTO_BOX.width}
      height={PHOTO_BOX.height}
      draggable={false}
      crossOrigin="anonymous"
      referrerPolicy="no-referrer"
    />
  );
}

function SheetBackground({ file }) {
  const [missing, setMissing] = useState(false);
  if (missing) {
    return <p className="sheet-missing">Add <code>public/forms/{file}</code> to show the printed form behind these fields.</p>;
  }
  return <img className="sheet-bg" src={asset(file)} alt="" draggable={false} onError={() => setMissing(true)} />;
}

export function AdmissionSheet({ data }) {
  const [dobDay, dobMonth, dobYear] = splitDate(data.dob);
  const [joinDay, joinMonth, joinYear] = splitDate(data.joiningDate);
  const pincode = String(data.pincode || '').replace(/\D/g, '').slice(0, 5);

  return (
    <article className="sheet" id="sheet-page-1" aria-label="Admission form preview">
      <SheetBackground file="page1.png" />
      <LineText x={596} y={46} w={88} size={14}>{data.formNo}</LineText>
      {data.photo && <FittedPhoto src={data.photo} />}
      <LineText x={115} y={240} w={408}>{data.name}</LineText>
      <LineText x={173} y={264} w={350}>{data.fatherName}</LineText>
      <LineText x={179} y={288} w={344}>{data.motherName}</LineText>
      <LineText x={208} y={312} w={314}>{data.fatherMobile}</LineText>
      <LineText x={213} y={335} w={310}>{data.motherMobile}</LineText>
      <LineText x={156} y={358} w={368}>{data.occupation}</LineText>
      <LineText x={102} y={445} w={140}>
        {[data.std, data.batchName].filter(Boolean).join(' - ')}
      </LineText>
      <LineText x={452} y={445} w={132}>{data.sem}</LineText>
      <LineText x={224} y={469} w={436}>{data.lastPercentage}</LineText>
      <LineText x={125} y={491} w={534}>{data.school}</LineText>
      <LineText x={173} y={514} w={50} align="center">{dobDay}</LineText>
      <LineText x={246} y={514} w={46} align="center">{dobMonth}</LineText>
      <LineText x={314} y={514} w={82} align="center">{dobYear}</LineText>
      <LineText x={336} y={537} w={324}>{data.board}</LineText>
      <LineText x={127} y={612} w={108}>{data.flatNo}</LineText>
      <LineText x={353} y={612} w={100}>{data.streetNo}</LineText>
      {pincode.split('').map((digit, index) => {
        const center = [564, 590, 615, 641, 666][index];
        return (
          <div
            key={`${digit}-${index}`}
            className="ink ink-cell"
            style={{ left: center - 9, top: 598, width: 18, height: 13, fontSize: 12 }}
          >
            {digit}
          </div>
        );
      })}
      <LineText x={125} y={634} w={546}>{data.society}</LineText>
      <LineText x={108} y={657} w={562}>{data.area}</LineText>
      <LineText x={149} y={727} w={520}>{data.reference}</LineText>
      <LineText x={176} y={752} w={46} align="center">{joinDay}</LineText>
      <LineText x={246} y={752} w={44} align="center">{joinMonth}</LineText>
      <LineText x={311} y={752} w={84} align="center">{joinYear}</LineText>
      {data.fees.map((row, index) => {
        const band = FEE_ROWS[index];
        const values = [row.sem, row.fees, row.paid, row.pending, row.signDate];
        return values.map((value, column) => (
          <CellText
            key={`${index}-${column}`}
            x={FEE_COLS[column].x}
            y={band.top}
            w={FEE_COLS[column].w}
            h={band.h}
            size={String(value || '').length > 10 ? 11 : 12}
          >
            {value}
          </CellText>
        ));
      })}
      <LineText x={140} y={971} w={170}>{data.branchHead}</LineText>
      <LineText x={545} y={971} w={140}>{data.parentsHead}</LineText>
    </article>
  );
}

export function ResultSheet({ data }) {
  const notes = useMemo(() => wrapNoteLines(data.notes), [data.notes]);

  return (
    <article className="sheet" id="sheet-page-2" aria-label="Instructions and result preview">
      <SheetBackground file="page2.png" />
      {GENERAL_INSTRUCTIONS.map((text, index) => {
        const cy = INSTRUCTION_CENTERS[index];
        const wraps = index === 2;
        const fontSize = 12.5;
        const top = wraps ? cy - 8 : cy - Math.round(fontSize / 2);
        return (
          <div
            key={index}
            className="ink ink-wrap"
            style={{ left: 60, top, width: 630, fontSize, color: '#21212e', fontWeight: 600 }}
          >
            {text}
          </div>
        );
      })}
      {SUBJECTS.map((subject, index) => {
        const band = MARK_ROWS[index];
        const left = data.marksLeft[subject];
        const right = data.marksRight[subject];
        return (
          <div key={subject}>
            <CellText x={MARK_COLS.leftTotal.x} y={band.top} w={MARK_COLS.leftTotal.w} h={band.h}>{left.total}</CellText>
            <CellText x={MARK_COLS.leftMarks.x} y={band.top} w={MARK_COLS.leftMarks.w} h={band.h}>{left.marks}</CellText>
            <CellText x={MARK_COLS.rightTotal.x} y={band.top} w={MARK_COLS.rightTotal.w} h={band.h}>{right.total}</CellText>
            <CellText x={MARK_COLS.rightMarks.x} y={band.top} w={MARK_COLS.rightMarks.w} h={band.h}>{right.marks}</CellText>
          </div>
        );
      })}
      <LineText x={140} y={620} w={90} align="center">{data.sem1PR}</LineText>
      <LineText x={386} y={620} w={90} align="center">{data.sem2PR}</LineText>
      <LineText x={599} y={620} w={84} align="center">{data.pr}</LineText>
      {notes.lines.map((line, index) => (
        <LineText key={index} x={48} y={NOTE_LINES[index]} w={630} size={14}>{line}</LineText>
      ))}
      <LineText x={145} y={890} w={180}>{data.branchHead}</LineText>
      <LineText x={540} y={890} w={140}>{data.parentsHead}</LineText>
    </article>
  );
}
