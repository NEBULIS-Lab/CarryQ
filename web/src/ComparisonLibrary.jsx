import React, { useEffect, useRef, useState } from 'react';
import videos from './videos.json';

const media = name => import.meta.env.BASE_URL + 'media/' + name;
const filters = ['All', 'Replay', 'Closed-loop'];
const duration = seconds => '0:' + String(Math.round(seconds)).padStart(2, '0');

const taskGoals = {
  scalar_pan_d32_b4: 'Place the frying pan on the stove',
  vector_bowl_d23_b4: 'Set the black bowl on top of the cabinet',
  praxis_ketchup_d49_b4: 'Place the ketchup bottle in the tray',
  spatial_cookiebox_t15_b4: 'Move the bowl from the cookie box to the plate',
  pro_stove_t15_b4: 'Move the bowl from the stove to the plate',
  online_objects_layout_101_b4: 'Move the bowl to the plate in a rearranged scene',
  can_dsrl_40009_b4: 'Place the can in the bin',
  robotwin_switch_100008_b4: 'Turn the switch',
};

function sourceDescription(item) {
  if (item.group === 'Replay') return 'Both encoders replay the same recorded commands.';
  if (item.source_id.startsWith('robotwin')) return 'Paired SeedPolicy recordings from a separate qualitative run.';
  return 'Saved closed-loop executions from a matched initial state.';
}

export default function ComparisonLibrary() {
  const [filter, setFilter] = useState('All');
  const [selected, setSelected] = useState(videos[0]);
  const [failed, setFailed] = useState(false);
  const player = useRef(null);
  const library = useRef(null);
  const [nearby, setNearby] = useState(false);
  const visible = videos.filter(item => filter === 'All' || item.group === filter);

  useEffect(() => {
    if (!window.IntersectionObserver) {
      setNearby(true);
      return;
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setNearby(true);
        observer.disconnect();
      }
    }, { rootMargin: '400px 0px' });
    observer.observe(library.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const element = player.current;
    if (!element || !window.IntersectionObserver) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) element.pause();
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [selected, failed]);

  function select(item) {
    setFailed(false);
    setSelected(item);
  }

  function changeFilter(group) {
    setFilter(group);
    if (group !== 'All' && selected.group !== group) {
      select(videos.find(item => item.group === group));
    }
  }

  return <section className="wrap section comparison-library" id="gallery" ref={library} aria-labelledby="comparisons">
    <div className="section-head">
      <h2 id="comparisons">Recorded task comparisons</h2>
      <p>Watch matched 4-bit executions side by side. Each selected clip shows a task that CarryQ completes and Memoryless misses.</p>
    </div>
    <div className="comparison-layout">
      <figure className="comparison-film">
        <div className="film-screen">
          {failed ? <div className="film-fallback">
            <img src={media(selected.poster)} alt={selected.title + ' comparison still'} />
            <a className="button" href={media(selected.file)}>Open video file</a>
          </div> : <video key={selected.file} ref={player} controls playsInline muted preload="none"
            width={selected.width} height={selected.height} src={nearby ? media(selected.file) : undefined}
            poster={nearby ? media(selected.poster) : undefined} onError={() => setFailed(true)}
            aria-label={selected.title + ' · Memoryless and CarryQ comparison'} />}
        </div>
        <figcaption>
          <h3>{taskGoals[selected.source_id]}</h3>
          <p>{selected.title} · {sourceDescription(selected)}</p>
        </figcaption>
      </figure>
      <div className="film-browser">
        <div className="tabs film-filters" role="group" aria-label="Filter recordings">
          {filters.map(group => <button key={group} aria-pressed={filter === group}
            onClick={() => changeFilter(group)}>{group}</button>)}
        </div>
        <div className="film-clips" role="group" aria-label="Choose a recording">
          {visible.map(item => <button className="clip-option" key={item.file}
            aria-pressed={selected.file === item.file} onClick={() => select(item)}>
            <img loading="lazy" decoding="async" src={media(item.poster.replace(/\.jpg$/, '-thumb.webp'))} width="78" height="44" alt="" />
            <span>{item.title}</span><time>{duration(item.duration_seconds)}</time>
          </button>)}
        </div>
      </div>
    </div>
  </section>;
}
