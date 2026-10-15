import { useEffect, useRef, useState } from 'react';
import { AirplaneLandingIcon, ChatCircleDotsIcon, DownloadSimpleIcon } from '@phosphor-icons/react';
import { reducedMotion, scrollToTarget } from '../../lib/motion';
import { hidePlane, showPlane } from '../../three/planeBus';
import { TRAFFIC } from '../../three/trafficSchedule';
import Footer from '../layout/Footer';
import { useT, useLang, localDigits } from '../../i18n';
import dict from '../../i18n/ui/finale';
import release from '../../data/release.generated.json';
import './finale.css';

// A separate airport observation deck. The main cruise aircraft never
// hands over to this scene; only background traffic lands here.

function Board({ t, traffic }) {
  return (
    <div className="fin-board" role="group" aria-label={t('boardTitle')}>
      <div className="fin-board-top">
        <b>{t('boardTitle')}</b>
        <span>{t('airport')}</span>
      </div>
      <table>
        <thead>
          <tr>
            <th scope="col" style={{ width: '24%' }}>
              {t('colFlight')}
            </th>
            <th scope="col" style={{ width: '27%' }}>
              {t('colFrom')}
            </th>
            <th scope="col" style={{ width: '28%' }}>
              {t('colStatus')}
            </th>
            <th scope="col">{t('colGate')}</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>SUV-1478</td>
            <td>{t('fromJkr')}</td>
            <td className="is-live" aria-live="polite">
              <span className="fin-flip">
                AIRBORNE
              </span>
            </td>
            <td className="is-live">OPEN</td>
          </tr>
          {TRAFFIC.map(f=><tr key={f.call}><td>{f.call}</td><td>{f.from}<small className="traffic-destination">→ {f.to}</small></td><td className={traffic?.some(r=>r.call===f.call)?'is-live':'is-dim'}>{traffic?.find(r=>r.call===f.call)?.status||'EXPECTED'}</td><td className="is-dim">{f.call==='SHUV-ACB'?'09R':'27L'}</td></tr>)}
          <tr>
            <td>9N-KLY</td>
            <td className="is-dim">TBF</td>
            <td className="is-dim">{t('kalyaniStatus')}</td>
            <td className="is-dim">TBF</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

function Card({ t, className = '', onFocus }) {
  const toContact = (e) => {
    e.preventDefault();
    scrollToTarget('#contact');
  };
  return (
    <div className={`fin-note fin-card ${className}`} onFocus={onFocus}>
      <p className="t-label fin-kicker">{t('cardKicker')}</p>
      <h3>{t('cardTitle')}</h3>
      <p>{t('cardText')}</p>
      <ul className="fin-chips">
        <li className="chip">{t('chip1', { cgpa: localDigits('8.61') })}</li>
        <li className="chip">{t('chip2', { n: localDigits(2) })}</li>
        <li className="chip">{t('chip3')}</li>
      </ul>
      <div className="fin-actions">
        <a className="btn btn-accent" href="/CV.pdf" download="Shuvam-Singh-CV.pdf">
          <DownloadSimpleIcon size={18} weight="bold" aria-hidden="true" />
          {t('cv')}
        </a>
        <a className="btn btn-ghost" href="#contact" onClick={toContact}>
          <ChatCircleDotsIcon size={18} weight="bold" aria-hidden="true" />
          {t('contact')}
        </a>
      </div>
    </div>
  );
}

export default function Finale() {
  const t=useT(dict),lang=useLang(),reduced=useRef(reducedMotion()).current;
  const [ready,setReady]=useState(false),[failed,setFailed]=useState(false),[traffic,setTraffic]=useState([]);
  const [exploring,setExploring]=useState(false),[paused,setPaused]=useState(reduced),[selected,setSelected]=useState(null),[retry,setRetry]=useState(0);
  const trackRef=useRef(null),canvasRef=useRef(null),sceneRef=useRef(null),exploreRef=useRef(null);
  useEffect(()=>{
    let alive=true,scene,resize,inView=false,loading=false,viewportFrame=0;
    const canvas=canvasRef.current;
    setReady(false);setFailed(false);
    const visibility=()=>scene?.setActive(inView&&!document.hidden);
    const fail=()=>{if(alive){setFailed(true);setReady(false);setExploring(false);scene?.setActive(false);}};
    const contextLost=e=>{e.preventDefault();fail();};
    const load=()=>import('../../three/AirportScene').then(({createAirportScene})=>{
      if(!alive)return;
      try{scene=createAirportScene(canvas,{reducedMotion:reduced,onTraffic:rows=>{if(alive)setTraffic(rows);},onSelect:call=>{if(alive)setSelected(call);}});sceneRef.current=scene;
        resize=new ResizeObserver(()=>{const r=canvas.getBoundingClientRect();scene.resize(r.width,r.height);});resize.observe(canvas);
        scene.ready.then(()=>{if(alive)setReady(true);}).catch(fail);
        visibility();
      }catch{fail();}
    }).catch(fail);
    // The airport does not allocate another WebGL world at the top of the page.
    // Read the actual viewport once per scroll frame. This also works when
    // a browser's clipped page container prevents intersection notifications.
    const checkViewport=()=>{viewportFrame=0;if(!alive)return;const rect=trackRef.current.getBoundingClientRect();
      if(!loading&&rect.top<innerHeight+800&&rect.bottom>-800){loading=true;load();}
      const visible=rect.top<innerHeight&&rect.bottom>0;
      if(visible!==inView){inView=visible;visibility();if(inView)hidePlane('airport-observation');else{showPlane('airport-observation');setExploring(false);}}
    };
    const scheduleViewport=()=>{if(!viewportFrame)viewportFrame=requestAnimationFrame(checkViewport);};
    const layout=new ResizeObserver(scheduleViewport);layout.observe(document.getElementById('main'));
    window.addEventListener('scroll',scheduleViewport,{passive:true});window.addEventListener('resize',scheduleViewport);checkViewport();
    document.addEventListener('visibilitychange',visibility);canvas.addEventListener('webglcontextlost',contextLost);
    return()=>{alive=false;cancelAnimationFrame(viewportFrame);layout.disconnect();resize?.disconnect();window.removeEventListener('scroll',scheduleViewport);window.removeEventListener('resize',scheduleViewport);document.removeEventListener('visibilitychange',visibility);canvas.removeEventListener('webglcontextlost',contextLost);scene?.dispose();sceneRef.current=null;showPlane('airport-observation');};
  },[reduced,retry]);
  useEffect(()=>{sceneRef.current?.setExploring(exploring);},[exploring,ready]);
  useEffect(()=>{sceneRef.current?.setPaused(paused);},[paused,ready]);
  const toggleExplore=()=>{const next=!exploring;setExploring(next);if(next)canvasRef.current?.focus({preventScroll:true});};
  const view=name=>{setExploring(true);sceneRef.current?.setView(name);};
  const keyDown=e=>{if(e.key==='Escape'&&exploring){e.preventDefault();setExploring(false);exploreRef.current?.focus({preventScroll:true});}else if(e.target===canvasRef.current&&exploring){if(['+','=','-','0'].includes(e.key)){e.preventDefault();if(e.key==='0')sceneRef.current?.setView('overview');else sceneRef.current?.zoom(e.key==='-'?1.25:.8);}}};
  const pointer=e=>{if(e.pointerType!=='mouse')return;const r=trackRef.current.getBoundingClientRect();sceneRef.current?.setPointer((e.clientX-r.left)/r.width-.5,(e.clientY-r.top)/r.height-.5);};
  const text={en:['OBSERVATION DECK / OPEN DESTINATIONS','The airport never stands still.','Arrivals, connections, and a little life between flights. SUV-1478 is still out there, following its own route.','Mostly arrivals · Remote departures on 09R','LIVE AIRPORT / 27L + 09R'],ne:['अवलोकन डेक / खुला गन्तव्य','विमानस्थल चलिरहन्छ।','आगमन र नयाँ यात्राहरू। SUV-1478 अझै आफ्नै मार्गमा उड्दैछ।','धेरैजसो आगमन · टाढाको 09R बाट प्रस्थान','प्रत्यक्ष विमानस्थल / 27L + 09R'],mai:['अवलोकन डेक / खुलल गन्तव्य','विमानस्थल चलैत रहैत अछि।','आगमन आ नव यात्रा। SUV-1478 एखनो अपन मार्ग पर उड़ैत अछि।','अधिकतर आगमन · दूरक 09R सँ प्रस्थान','प्रत्यक्ष विमानस्थल / 27L + 09R']}[lang];
  const ui={en:{explore:'Explore airport',exit:'Return to page',pause:'Pause traffic',play:'Resume traffic',overview:'Overview',runway:'Runway',terminal:'Terminal',tower:'Tower',zoomIn:'Zoom in',zoomOut:'Zoom out',help:'Drag to orbit · Pinch or scroll to zoom · Shift-drag / arrows to pan · Esc to exit',idle:'Your observation deck. Choose a view or explore at your own pace.',hint:'Select an active flight for details. Baggage: mostly ideas.',close:'Close flight details',retry:'Reload airport',hold:'TRAFFIC PAUSED',unit:'Illustrative flight data',choose:'Flight details'},ne:{explore:'विमानस्थल घुम्नुहोस्',exit:'पृष्ठमा फर्कनुहोस्',pause:'उडान रोक्नुहोस्',play:'उडान चलाउनुहोस्',overview:'समग्र दृश्य',runway:'धावनमार्ग',terminal:'टर्मिनल',tower:'टावर',zoomIn:'नजिक हेर्नुहोस्',zoomOut:'टाढा हेर्नुहोस्',help:'घुमाउन तान्नुहोस् · जुम गर्न पिन्च वा स्क्रोल · सार्न Shift वा एरो · बाहिरिन Esc',idle:'आफ्नो गतिमा विमानस्थलको अवलोकन गर्नुहोस्।',hint:'विवरणका लागि उडान छान्नुहोस्। सामान: धेरैजसो विचार।',close:'विवरण बन्द गर्नुहोस्',retry:'फेरि लोड गर्नुहोस्',hold:'उडान रोकिएको',unit:'काल्पनिक उडान विवरण',choose:'उडान विवरण'},mai:{explore:'विमानस्थल घुमू',exit:'पृष्ठ पर लौटू',pause:'उड़ान रोकू',play:'उड़ान चलाउ',overview:'सम्पूर्ण दृश्य',runway:'धावनमार्ग',terminal:'टर्मिनल',tower:'टावर',zoomIn:'लग सँ देखू',zoomOut:'दूर सँ देखू',help:'घुमेबाक लेल तानू · जुम लेल पिन्च वा स्क्रोल · सारबाक लेल Shift वा एरो · बाहर लेल Esc',idle:'अपन गतिसँ विमानस्थल देखू।',hint:'विवरण लेल उड़ान चुनू। सामान: बेसीतर विचार।',close:'विवरण बन्द करू',retry:'फेर लोड करू',hold:'उड़ान रोकल',unit:'काल्पनिक उड़ान विवरण',choose:'उड़ान विवरण'}}[lang];
  const flight=traffic.find(r=>r.call===selected);
  return <><section id="airport" className="fin airport-finale" aria-labelledby="fin-title">
    <div className="airport-concourse wrap">
      <header className="fin-head"><p className="t-label fin-kicker"><AirplaneLandingIcon size={18}/>{text[0]}</p><h2 id="fin-title" className="t-display fin-title">{text[1]}</h2><p className="t-lede">{text[2]}</p></header>
      <div className="airport-gate-grid"><Card t={t}/><Board t={t} traffic={traffic}/></div>
      <div className="arrival-boarding"><p className="t-label">BOARDING / THE NEXT CHAPTER</p><div><span>PASSENGER<b>SHUVAM SINGH</b></span><span>DESTINATION<b>JKR → TBA</b><small>{t('gateFuture')}</small></span><span>SEAT<b>25A + 25B?</b></span><strong>SUV-1478<small>STILL FLYING</small></strong></div><span className="boarding-barcode" aria-hidden="true"/></div>
    </div>
    <Footer airport/>
  </section>
  <section id="landing" className="airport-observation" aria-label="Airport observation deck" ref={trackRef} onPointerMove={pointer} onKeyDown={keyDown}>
    <div className="airport-deck-heading"><span className="t-label">{text[4]}</span><span>{text[3]}</span></div>
    <div className="airport-controls" aria-label="Airport camera controls">
      <button type="button" ref={exploreRef} className="airport-explore" disabled={!ready} aria-pressed={exploring} aria-controls="airport-canvas" onClick={toggleExplore}>{exploring?ui.exit:ui.explore} <span aria-hidden="true">{exploring?'↩':'↗'}</span></button>
      <div className="airport-view-presets">{['overview','runway','terminal','tower'].map(name=><button type="button" disabled={!ready} key={name} onClick={()=>view(name)}>{ui[name]}</button>)}</div>
      <div className="airport-zoom-controls"><button type="button" disabled={!ready} aria-label={ui.zoomIn} onClick={()=>sceneRef.current?.zoom(.8)}>＋</button><button type="button" disabled={!ready} aria-label={ui.zoomOut} onClick={()=>sceneRef.current?.zoom(1.25)}>−</button></div>
      <button type="button" disabled={!ready} aria-pressed={paused} onClick={()=>setPaused(!paused)}>{paused?ui.play:ui.pause}</button>
    </div>
    <p className="airport-control-help" id="airport-instructions">{exploring?ui.help:ui.idle}</p>
    <div className={`airport-panorama${exploring?' is-exploring':''}`}><canvas id="airport-canvas" ref={canvasRef} tabIndex={exploring?0:-1} data-lenis-prevent={exploring?'true':undefined} aria-describedby="airport-instructions" aria-label="Interactive airport with terminals, arriving aircraft and ground traffic"/>{!ready&&<div className="fin-loading" role="status"><p>{failed?t('unavailable'):t('loading')}</p>{failed&&<button type="button" className="btn btn-ghost" onClick={()=>setRetry(n=>n+1)}>{ui.retry}</button>}</div>}
      <div className={`airport-deck-live${paused?' is-paused':''}`}><span className="airport-status-dot"/>{paused&&<span>{ui.hold}</span>} {traffic.filter(r=>r.visible).map(r=><button type="button" key={r.call} aria-label={`${ui.choose}: ${r.call}`} aria-pressed={selected===r.call} onClick={()=>setSelected(selected===r.call?null:r.call)}>{r.call} · {r.status}</button>)}</div>
      {flight&&<aside className="airport-flight-detail" aria-label={`${ui.choose}: ${flight.call}`}><button className="airport-detail-close" type="button" aria-label={ui.close} onClick={()=>setSelected(null)}>×</button><small>{ui.unit}</small><strong>{flight.call}</strong><p>{flight.from} → {flight.to}</p><dl><div><dt>GS</dt><dd>{flight.speed} kt</dd></div><div><dt>AGL</dt><dd>{flight.altitude} ft</dd></div><div><dt>RWY</dt><dd>{flight.call==='SHUV-ACB'?'09R':'27L'}</dd></div></dl><span>{flight.status}</span></aside>}
      <span className="airport-deck-caption">SHUVAM INTERNATIONAL <small>{ui.hint}</small></span>
    </div>
    <div className="airport-deployment">{release.code} · {release.npt} · {release.shortCommit}</div>
  </section></>;
}
