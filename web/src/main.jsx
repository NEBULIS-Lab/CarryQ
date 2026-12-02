import React, { useState, useEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import ComparisonLibrary from './ComparisonLibrary.jsx';
import insertion from './insertion.json';
import real from './real.json';
import './style.css';
import { TemporalEvidence } from './MethodFigures.jsx';
import CodewordExplorer from './CodewordExplorer.jsx';
import {MotivationDiagram,SystemArchitecture} from "./ResearchDiagrams.jsx";
import Workcell from './Workcell.jsx';
import './refinement.css';
import './project-page.css';
import './brand.css';
const BASE = import.meta.env.BASE_URL;
const file = p => BASE + p;
const codeLink = import.meta.env.VITE_SUPPLEMENTARY === 'true' ? '../code/README.md' : 'https://github.com/NEBULIS-Lab/CarryQ';
const paper = file('paper.pdf');
const supplement = import.meta.env.VITE_SUPPLEMENTARY === 'true' ? '../appendix.pdf' : file('appendix.pdf');
const fmt = n => Number(n).toFixed(2);
const links = [
  ['demo', 'Demo'], ['motivation', 'Motivation'], ['method', 'Method'],
  ['analysis', 'Analysis'], ['real', 'Real robot'], ['results', 'Results'], ['gallery', 'Videos']
];

function Wordmark() {
  return <img className="project-logo" src={file('brand/carryq-logo.svg')} width={122} height={35} alt="" />;
}

function Navigation() {
  const [expanded, setExpanded] = useState(false);
  const [active, setActive] = useState('');
  const toggle = useRef(null);
  const nav = useRef(null);

  useEffect(() => {
    const sections = links.map(([id]) => document.getElementById(id)).filter(Boolean);
    let frame = 0;
    function update() {
      frame = 0;
      let current = '';
      for (const section of sections) {
        if (section.getBoundingClientRect().top <= 105) current = section.id;
      }
      setActive(current);
    }
    function schedule() {
      if (!frame) frame = window.requestAnimationFrame(update);
    }
    schedule();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      window.cancelAnimationFrame(frame);
    };
  }, []);

  useEffect(() => {
    if (!expanded) return;
    function dismiss(event) {
      if (!nav.current?.contains(event.target)) setExpanded(false);
    }
    function escape(event) {
      if (event.key === 'Escape') { setExpanded(false); toggle.current?.focus(); }
    }
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('focusin', dismiss);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('focusin', dismiss);
      document.removeEventListener('keydown', escape);
    };
  }, [expanded]);

  return <nav className="nav" ref={nav} aria-label="Project sections">
    <div className="wrap nav-inner">
      <a className="brand wordmark" href="#" aria-label="CarryQ, back to top" onClick={() => setExpanded(false)}><Wordmark /></a>
      <button className="mobile-sections" ref={toggle} aria-expanded={expanded} aria-controls="section-links"
        onClick={() => setExpanded(!expanded)}>Sections <span aria-hidden="true">{expanded ? '−' : '+'}</span></button>
      <div className="nav-links" id="section-links" data-expanded={expanded}>
        {links.map(([id, label]) => <a key={id} href={'#' + id} aria-current={active === id ? 'location' : undefined}
          onClick={() => setExpanded(false)}>{label}</a>)}
      </div>
    </div>
  </nav>;
}

function SectionHead({
  n,
  title,
  children
}) {
  return <div className="section-head"><h2>{title}</h2>{children && <p>{children}</p>}</div>;
}

const resultSets = {
  Replay: {
    note: 'Fixed-source replay on six sensitivity-selected LIBERO tasks, conditioned on successful continuous references. Each pair shares source commands, codewords, decoder and budget.',
    rows: [['Scalar', 66.08, 96.04, 'Gain 95% CI [27.27, 32.68] pp'], ['Vector codebook', 70.13, 78.97, 'Gain 95% CI [5.07, 12.59] pp'], ['Native Praxis', 64.34, 95.01, 'Gain 95% CI [28.46, 32.84] pp']]
  },
  'Additional tasks': {
    note: 'Twelve independently selected LIBERO tasks. Unconditional task-balanced success over 120 demonstrations at 4 and 6 bits.',
    rows: [['12-task extension', 58.75, 92.92, '141 → 223 successes / 240 conditions']]
  },
  'Closed-loop': {
    note: 'Frozen policies, paired initial states and per-arm replanning. Each row retains its own action interface and evaluation protocol.',
    rows: [['OpenVLA-OFT · Spatial', 98.75, 100, '80 initial states; gain CI [0.00, 3.75] pp'], ['OpenVLA-OFT · Pro', 95, 97.5, '80 initial states; gain CI [−2.50, 7.50] pp'], ['OpenVLA-OFT · Plus', 78.75, 83.75, '80 initial states; gain CI [−3.75, 13.75] pp'], ['SeedPolicy · RoboTwin', 20.83, 33.33, '25 → 40 / 120; six settings'], ['robomimic · Can', 52.25, 57.75, '209 → 231 / 400; confirmation cohort']]
  }
};
function Bars({
  rows
}) {
  return <div className="bars">{rows.map(([label, ml, cq, detail]) => <div className="bar-row" key={label}><div className="bar-label"><strong>{label}</strong><span>+{fmt(cq - ml)} pp</span></div><div className="bar-track" title={`Memoryless ${fmt(ml)}%`}><span className="bar ml" style={{
          width: ml + '%'
        }} /><b>{fmt(ml)}%</b></div><div className="bar-track" title={`CarryQ ${fmt(cq)}%`}><span className="bar cq" style={{
          width: cq + '%'
        }} /><b>{fmt(cq)}%</b></div><p>{detail}</p></div>)}</div>;
}
function Results() {
  const [table, setTable] = useState(false);
  const [bits, setBits] = useState(8);
  const fine = ['USB-C', 'Charger'].map(task => {
    const get = method => insertion.find(row => +row.bits === bits && row.task === task && row.method === method);
    return [task, +get('Memoryless').s2_pct, +get('CarryQ').s2_pct, `${get('Memoryless').s2_successes} → ${get('CarryQ').s2_successes} / 120 episodes`];
  });
  return <section id="results" className="wrap section">
    <SectionHead title="Execution across tokenizers, tasks and policies">Task success with Memoryless and CarryQ under the same action interface.</SectionHead>
    <div className="chart-top evaluation-top"><div className="legend"><span className="baseline">Memoryless</span><span className="ours">CarryQ</span></div><button className="text-button" onClick={()=>setTable(!table)}>{table?'Chart view':'Table view'}</button></div>
    <div className="evaluation-grid">
      {Object.entries(resultSets).map(([name,data])=><article className={"panel-surface evaluation-card evaluation-"+({Replay:"replay","Additional tasks":"additional","Closed-loop":"closed"}[name])} key={name}>
        <div className="evaluation-heading"><h3>{name}</h3></div>
        {table ? <div className="table-scroll"><table><thead><tr><th>Setting</th><th>ML</th><th>CarryQ</th><th>Gain (pp)</th></tr></thead><tbody>{data.rows.map(([label,a,b,note])=><tr key={label}><td>{label}<small>{note}</small></td><td>{fmt(a)}%</td><td>{fmt(b)}%</td><td>+{fmt(b-a)}</td></tr>)}</tbody></table></div> : name==='Additional tasks' ? <div className="additional-summary">
          <div className="additional-stat"><span>Memoryless</span><strong className="baseline">58.75<small>%</small></strong><small>141 / 240</small></div>
          <div className="additional-stat"><span>CarryQ</span><strong className="ours">92.92<small>%</small></strong><small>223 / 240</small></div>
          <div className="cohort-gain">+34.17 <span>percentage points</span></div>
        </div> : <Bars rows={data.rows}/>}
        <p className="caption evaluation-note">{data.note}</p>
      </article>)}
    </div>
    <div className="insertion-result"><div><div className="eyebrow">Fine insertion · OpenVLA-OFT</div><h3>Temporal feedback at finer precision.</h3><p>USB-C and two-blade charger insertion with Franka Panda in MuJoCo. Each method uses 120 episodes per task and bit width.</p><div className="tabs" aria-label="Insertion bit width">{[8,6,4].map(b=><button key={b} aria-pressed={bits===b} onClick={()=>setBits(b)}>{b} bits</button>)}</div><p className="small">H = 8 · K = 4 · 10 Hz<br/>S2: completed insertion</p></div><div className="panel-surface"><Bars rows={fine}/></div></div>
  </section>;
}
function Real() {
  return <section className="section wrap" id="real">
    <SectionHead n="Real robot" title="Real-robot charging connector insertion">Charging connector insertion on PiPER with π₀.₅. The goal is complete insertion into a power strip, verified by electrical connection.</SectionHead>
    <div className="real-photos">{[1,2,3].map(i=><figure key={i}>
      <picture>
        <source type="image/webp" srcSet={file(`media/real-${i}-400.webp`) + ' 400w, ' + file(`media/real-${i}-800.webp`) + ' 800w'}
          sizes="(max-width: 600px) calc((100vw - 46px) / 3), (max-width: 1180px) calc((100vw - 76px) / 3), 368px" />
        <img loading="lazy" decoding="async" width="800" height="800" src={file(`media/real-${i}.jpg`)} alt={['Real PiPER arm approaching the power strip','Charging connector aligned with the socket','Charging connector successfully inserted'][i-1]}/></picture>
      <figcaption><span>0{i}</span>{['Approach','Align','Insert'][i-1]}</figcaption></figure>)}</div>
    <div className="real-result-head"><h3>Real-robot success</h3><p>50 trials per method · 10 Hz · K = 4</p></div>
    <div className="real-table-wrap"><table className="real-results-table" aria-label="Real robot completed insertion and alignment success rates">
      <thead><tr><th>Bits</th><th>Memoryless</th><th>CarryQ</th><th>Gain</th><th>Alignment</th></tr></thead>
      <tbody>{[4,6].map(bits=>{
        const ml=real.find(row=>row.method==='Memoryless' && +row.bits_per_coordinate===bits);
        const cq=real.find(row=>row.method==='CarryQ' && +row.bits_per_coordinate===bits);
        return <tr key={bits} aria-label={`${bits}-bit real robot results`}><th>{bits}-bit</th><td className="baseline">{ml.insertion_power_pct}%</td><td className="ours">{cq.insertion_power_pct}%</td><td>+{+cq.insertion_power_pct-ml.insertion_power_pct} pp</td><td className="alignment-pair"><span>{ml.alignment_pct}%</span><i>→</i><span>{cq.alignment_pct}%</span></td></tr>;
      })}</tbody>
    </table></div>
  </section>;
}

function MethodSection() {
  return <section className="section wrap" id="method">
      <SectionHead n="Method" title="Carry error forward through the token sequence">
        CarryQ uses the residual from earlier choices to adjust the next quantizer input.
        A short memory state lets successive errors compensate within the same action interface.
      </SectionHead>
      <SystemArchitecture />
      <div className="method-concepts">
        <article><h3>Residual addition</h3><p>The previous discrepancy adjusts the next source command before token selection.</p></article>
        <article><h3>Fixed action interface</h3><p>The vocabulary, decoder and token budget stay matched within each comparison.</p></article>
        <article><h3>Window-level feedback</h3><p>Carry the remaining residual across executed actions and reset at the next chunk or query.</p></article>
      </div>
      <div className="mechanism-heading">
        <h3>Follow every codeword choice</h3>
        <p>Change the requested increment or the reset interval to see when the selected codeword switches.</p>
      </div>
      <CodewordExplorer />
      <div className="integration-panel">
        <div>
          <h3>Prediction-time encoding</h3>
          <p>Completed policy predictions feed into CarryQ before control.</p>
          <div className="integration-flow"><span>Policy chunk</span><i>→</i><span className="highlight">CarryQ</span><i>→</i><span>Decode</span><i>→</i><span>Execute K</span></div>
          <small>OpenVLA-OFT · Can · SeedPolicy · π₀.₅ + PiPER</small>
        </div>
        <div>
          <h3>Encoded training targets</h3>
          <p>CarryQ also constructs labels for a token-predicting policy.</p>
          <div className="integration-flow"><span>Source actions</span><i>→</i><span className="highlight">CarryQ labels</span><i>→</i><span>Train policy</span></div>
          <small>BAR-Smol with native Praxis tokens</small>
        </div>
      </div>
    </section>;
}
function Citation() {
  const [message, setMessage] = useState('Copy BibTeX');
  const source = useRef(null);
  const bibtex = `@misc{liu2026carryq,
  title = {CarryQ: Temporal Error Compensation for Robot Action Tokenization},
  author = {Liu, Shuaijun and You, Feiyang and Zhang, Chenglong and Hao, Shuyang and Wu, Chengyu and Su, Ningxin},
  year = {2026},
  eprint = {2611.35389},
  archivePrefix = {arXiv},
  primaryClass = {cs.RO},
  url = {https://arxiv.org/abs/2611.35389}
}`;
  async function copyCitation() {
    try {
      await navigator.clipboard.writeText(bibtex);
      setMessage('Copied');
    } catch {
      const range = document.createRange();
      range.selectNodeContents(source.current);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      setMessage('Selected · copy manually');
    }
  }
  return <section className="section wrap citation" id="citation">
    <div className="citation-heading"><h2>Citation</h2><button onClick={copyCitation} aria-live="polite">{message}</button></div>
    <p><a href="https://arxiv.org/abs/2611.35389">arXiv:2611.35389</a></p>
    <pre><code ref={source}>{bibtex}</code></pre>
  </section>;
}

function App() {
  return <>
    <a className="skip" href="#main">Skip to content</a>
    <Navigation />
    <main id="main">
      <header className="hero wrap">
        <div className="hero-intro">
          <h1>Beyond Pointwise Accuracy:<br/><span>Temporal Error Structure in Robot Action Tokenization</span></h1>
          <p className="hero-description">CarryQ · Temporal residual-feedback action encoding</p>
          <div className="publication-people">
            <p className="publication-authors"><span>Shuaijun Liu</span><span>Feiyang You</span><span>Chenglong Zhang</span><span>Shuyang Hao</span><span>Chengyu Wu</span><a href="mailto:ningxinsu@hkust-gz.edu.cn" aria-label="Ningxin Su, corresponding author">Ningxin Su<sup>*</sup></a></p>
            <p className="publication-affiliation">The Hong Kong University of Science and Technology (Guangzhou)</p>
            <p className="publication-contact"><sup>*</sup> Corresponding author: <a href="mailto:ningxinsu@hkust-gz.edu.cn">ningxinsu@hkust-gz.edu.cn</a></p>
          </div>
          <div className="resource-buttons">
            <a className="button primary" href={paper}>Paper</a>
            <a className="button" href={codeLink}>Code</a>
            <a className="button" href={supplement}>Supplementary material</a>
          </div>
        </div>
        <Workcell />
        <div className="evidence-strip" aria-label="Memoryless to CarryQ success rates">
          <span className="evidence-key">Memoryless → CarryQ</span>
          <div title="Six LIBERO tasks with shared source commands"><span>Scalar replay</span><strong>66.08 → 96.04%</strong></div>
          <div title="USB-C and charger mean, 8-bit encoding"><span>Simulated insertion, 8 bit</span><strong>15.42 → 43.33%</strong></div>
          <div title="PiPER with π₀.₅, 6-bit encoding"><span>Real robot, 6 bit</span><strong>16 → 42%</strong></div>
        </div>
      </header>
      <section className="section wrap" id="motivation">
        <SectionHead n="The problem" title="Small rounding errors can persist">
          A plug may need several small sideways corrections to line up with a socket. Watch where the same commands take it under each encoder.
        </SectionHead>
        <MotivationDiagram />
      </section>
      <MethodSection />
      <TemporalEvidence />
      <Real />
      <Results />
      <ComparisonLibrary />
      <Citation />
    </main>
    <footer className="wrap"><a className="brand wordmark" href="#" aria-label="CarryQ"><Wordmark /></a><span>Temporal residual-feedback action encoding</span></footer>
  </>;
}
createRoot(document.getElementById('root')).render(<App />);
