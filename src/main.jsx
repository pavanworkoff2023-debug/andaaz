import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  ArrowLeft, ArrowRight, Camera, Check, ChefHat, CircleCheck,
  Clock3, Download, Flame, Languages, MessageCircle, Pause, Play, Plus,
  RotateCcw, Sparkles, UploadCloud, Video, WandSparkles, X
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import './styles.css';

const sampleRecipe = {
  title: 'Maa’s Paneer Butter Masala',
  subtitle: 'Extracted from your 4:32 family video',
  time: '35 min', servings: 4, difficulty: 'Medium',
  ingredients: [
    { name: 'Paneer', spoken: '“One full packet”', measure: '250 g', ratio: '1 part' },
    { name: 'Tomatoes', spoken: '“Four medium tomatoes”', measure: '4 medium / 320 g', ratio: '1.3 parts per 1 part paneer' },
    { name: 'Onion', spoken: '“One large onion”', measure: '1 large / 150 g', ratio: '½ part per 1 part paneer' },
    { name: 'Butter', spoken: '“A generous spoon, three times”', measure: '3 tbsp / 42 g', ratio: '1 tbsp per 85 g paneer', estimated: true },
    { name: 'Fresh cream', spoken: '“A little cream at the end”', measure: '3 tbsp / 45 ml', ratio: '1 tbsp per 85 g paneer', estimated: true },
    { name: 'Ginger-garlic paste', spoken: '“One spoon”', measure: '1 tbsp / 15 g', ratio: '1 tbsp per 250 g paneer' },
    { name: 'Kashmiri chilli', spoken: '“One small spoon”', measure: '1 tsp / 3 g', ratio: '1 tsp per 250 g paneer' },
    { name: 'Garam masala', spoken: '“Just a pinch”', measure: '½ tsp / 1.5 g', ratio: '½ tsp per 250 g paneer', estimated: true }
  ],
  steps: [
    { title: 'Build the base', time: '8 min', text: 'Heat 1 tbsp butter. Add sliced onion and cook until the edges turn light golden.', cue: 'Look for translucent onions with pale-gold edges—not brown.' },
    { title: 'Cook the masala', time: '10 min', text: 'Add ginger-garlic paste, tomatoes, chilli and salt. Cook until the tomatoes collapse.', cue: 'The masala is ready when butter begins to separate at the sides.' },
    { title: 'Blend it smooth', time: '5 min', text: 'Cool briefly, blend the mixture until silky, then strain it back into the pan.', cue: 'The sauce should coat the back of a spoon without visible pieces.' },
    { title: 'Finish the gravy', time: '8 min', text: 'Add paneer, cream, remaining butter and garam masala. Simmer gently.', cue: 'Keep the flame low after adding cream so the gravy stays smooth.' }
  ]
};

function App() {
  const [screen, setScreen] = useState('home');
  const [opening, setOpening] = useState(true);
  const [transitioning, setTransitioning] = useState(false);
  const [file, setFile] = useState(null);
  const [language, setLanguage] = useState('Hindi + English');
  const [progress, setProgress] = useState(0);
  const [activeStep, setActiveStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [checked, setChecked] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadError, setUploadError] = useState('');
  const [uploadedKey, setUploadedKey] = useState('');
  const [recipe, setRecipe] = useState(sampleRecipe);
  const [analysisError, setAnalysisError] = useState('');
  const videoUrl = useMemo(() => file ? URL.createObjectURL(file) : '', [file]);

  useEffect(() => () => {
    if (videoUrl) URL.revokeObjectURL(videoUrl);
  }, [videoUrl]);

  useEffect(() => {
    const welcome = setTimeout(() => setOpening(false), 1800);
    return () => clearTimeout(welcome);
  }, []);

  const navigate = nextScreen => {
    if (nextScreen === screen) return;
    setTransitioning(current => {
      if (current) return current;
      setTimeout(() => setScreen(nextScreen), 620);
      setTimeout(() => setTransitioning(false), 1050);
      return true;
    });
  };

  useEffect(() => {
    if (screen !== 'processing' || !uploadedKey) return;
    let cancelled = false;
    setProgress(0);
    setAnalysisError('');

    const timer = setInterval(() => {
      setProgress(value => Math.min(value + (value < 55 ? 3 : 1), 92));
    }, 900);

    const analyze = async () => {
      try {
        const request = await fetch('https://fpbdbfxk5ezibkhisdamqfovf40wjqsh.lambda-url.ap-south-1.on.aws/', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'analyze', key: uploadedKey, language })
        });
        const result = await request.json();
        if (!request.ok) throw new Error(result.error || result.message || 'Video analysis failed.');
        if (!result.recipe?.ingredients?.length || !result.recipe?.steps?.length) {
          throw new Error('The AI response did not contain a complete recipe.');
        }
        if (cancelled) return;
        clearInterval(timer);
        setRecipe(result.recipe);
        setProgress(100);
        setTimeout(() => navigate('recipe'), 700);
      } catch (error) {
        if (cancelled) return;
        clearInterval(timer);
        setAnalysisError(error.message || 'Could not understand this video.');
      }
    };

    analyze();
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [screen, uploadedKey]);

  const status = useMemo(() => progress < 28 ? 'Listening to every word…' : progress < 56 ? 'Watching hands and ingredients…' : progress < 82 ? 'Matching gestures with instructions…' : 'Writing your recipe…', [progress]);

  const startUpload = async () => {
    if (!file || uploading) return;
    setUploading(true);
    setUploadError('');
    setUploadProgress(0);
    try {
      const prepare = await fetch('https://fpbdbfxk5ezibkhisdamqfovf40wjqsh.lambda-url.ap-south-1.on.aws/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filename: file.name, contentType: file.type, fileSize: file.size })
      });
      const upload = await prepare.json();
      if (!prepare.ok) throw new Error(upload.message || 'Could not prepare the upload.');

      const form = new FormData();
      Object.entries(upload.fields).forEach(([key, value]) => form.append(key, value));
      form.append('file', file);

      await new Promise((resolve, reject) => {
        const request = new XMLHttpRequest();
        request.open('POST', upload.uploadUrl);
        request.upload.addEventListener('progress', event => {
          if (event.lengthComputable) {
            setUploadProgress(Math.min(100, Math.round((event.loaded / event.total) * 100)));
          }
        });
        request.addEventListener('load', () => {
          if (request.status >= 200 && request.status < 300) {
            setUploadProgress(100);
            resolve();
          } else {
            reject(new Error('The video could not be stored securely. Please try again.'));
          }
        });
        request.addEventListener('error', () => reject(new Error('The upload connection was interrupted. Please try again.')));
        request.addEventListener('abort', () => reject(new Error('The upload was cancelled.')));
        request.send(form);
      });

      setUploadedKey(upload.key);
      setActiveStep(0);
      setChecked([]);
      navigate('processing');
    } catch (error) {
      setUploadError(error.message || 'Upload failed. Please try again.');
    } finally {
      setUploading(false);
    }
  };

  return <div className="app-shell">
    {opening && <LoadingScene opening />}
    {transitioning && <LoadingScene />}
    <header className="nav">
      <button className="brand" onClick={() => navigate('home')}><span className="brand-mark">A</span><span>Andaaz</span></button>
      <div className="nav-right"><span className="saved"><Sparkles size={15}/> Family recipes, preserved</span><button className="avatar">P</button></div>
    </header>

    <main>
      {screen === 'home' && <Home onStart={() => navigate('upload')} />}
      {screen === 'upload' && <Upload file={file} setFile={setFile} language={language} setLanguage={setLanguage} uploading={uploading} uploadProgress={uploadProgress} uploadError={uploadError} onBack={() => navigate('home')} onStart={startUpload} />}
      {screen === 'processing' && <Processing progress={progress} status={status} error={analysisError} onBack={() => navigate('upload')} />}
      {screen === 'recipe' && <Recipe recipe={recipe} videoUrl={videoUrl} language={language} checked={checked} setChecked={setChecked} onCook={() => navigate('cook')} onBack={() => navigate('upload')} />}
      {screen === 'cook' && <Cook recipe={recipe} videoUrl={videoUrl} activeStep={activeStep} setActiveStep={setActiveStep} playing={playing} setPlaying={setPlaying} onExit={() => navigate('recipe')} onCompare={() => navigate('compare')} />}
      {screen === 'compare' && <Compare recipe={recipe} videoUrl={videoUrl} onAgain={() => navigate('cook')} onHome={() => navigate('home')} />}
    </main>
  </div>;
}

const loadingDishes = [
  { icon: '🍛', name: 'Dal tadka' }, { icon: '🥘', name: 'Paneer masala' },
  { icon: '🍚', name: 'Family biryani' }, { icon: '🥣', name: 'Sambar' },
  { icon: '🫓', name: 'Ghar ki roti' }
];

function LoadingScene({ opening = false }) {
  const [dish, setDish] = useState(0);
  useEffect(() => {
    const carousel = setInterval(() => setDish(value => (value + 1) % loadingDishes.length), 260);
    return () => clearInterval(carousel);
  }, []);
  return <div className={`food-loader ${opening ? 'opening-loader' : 'page-loader'}`}>
    {opening && <div className="loader-brand"><span className="brand-mark">A</span><strong>Andaaz</strong><small>Every family recipe has a story.</small></div>}
    <div className="dish-carousel" aria-label="Preparing your experience">
      {loadingDishes.map((item, index) => <div key={item.name} className={`dish-slide ${index === dish ? 'active' : ''}`}><span>{item.icon}</span><strong>{item.name}</strong></div>)}
      <span className="orbit-cup cup-one">☕</span><span className="orbit-cup cup-two">🥄</span><span className="orbit-cup cup-three">☕</span>
    </div>
    <div className="loader-message">{opening ? 'Serving memories…' : 'Adding a little andaaz…'}</div>
    <div className="loading-track"><i /></div>
  </div>;
}

function Home({ onStart }) {
  return <>
    <section className="hero">
      <div className="hero-copy">
        <span className="eyebrow"><WandSparkles size={16}/> Recipes live in people, not measurements.</span>
        <h1>Turn their <em>andaaz</em><br/>into a recipe forever.</h1>
        <p>Upload a family cooking video. Andaaz understands the words, gestures and visual cues—and turns them into a recipe anyone can recreate.</p>
        <div className="hero-actions"><button className="primary large" onClick={onStart}>Preserve a recipe <ArrowRight size={18}/></button><button className="text-btn"><Play size={16} fill="currentColor"/> See how it works</button></div>
        <div className="trust"><span><Check size={14}/> Any Indian language</span><span><Check size={14}/> No measurements needed</span><span><Check size={14}/> Ready in minutes</span></div>
      </div>
      <div className="hero-visual">
        <div className="video-card">
          <div className="kitchen-art"><span className="steam">∿</span><span className="pot">◡</span><div className="play-circle"><Play fill="currentColor"/></div></div>
          <div className="video-caption"><span className="live-dot"/> “Bas itna sa… you’ll know by the colour.”</div>
        </div>
        <div className="magic-arrow">✦</div>
        <div className="recipe-card-mini"><span className="tag">RECIPE CREATED</span><h3>Maa’s Paneer<br/>Butter Masala</h3><div className="mini-stats"><span>35 min</span><span>4 servings</span></div><div className="mini-lines"><i/><i/><i/><i/></div><span className="cue">Visual cue captured ✓</span></div>
      </div>
    </section>
    <section className="how"><span className="section-kicker">HOW ANDAAZ WORKS</span><h2>From memory to method—in three steps.</h2><div className="steps-grid">
      <Feature n="01" icon={<Video/>} title="Share the moment" text="Upload a cooking video in the language your family naturally speaks."/>
      <Feature n="02" icon={<Sparkles/>} title="We understand the andaaz" text="AI reads speech, gestures, timing and visual changes together."/>
      <Feature n="03" icon={<ChefHat/>} title="Cook it again" text="Get a clear recipe with visual checkpoints and guided cook-along."/>
    </div></section>
  </>;
}

function Feature({n, icon, title, text}) { return <article className="feature"><span className="feature-n">{n}</span><div className="feature-icon">{icon}</div><h3>{title}</h3><p>{text}</p></article>; }

function Upload({file, setFile, language, setLanguage, uploading, uploadProgress, uploadError, onBack, onStart}) {
  return <section className="page narrow"><button className="back" onClick={onBack}><ArrowLeft size={17}/> Back</button><div className="page-head"><span className="eyebrow"><UploadCloud size={16}/> PRESERVE A RECIPE</span><h1>Share a cooking memory.</h1><p>Choose a clear video where the cook and their hands are visible. Natural conversation is perfect.</p></div>
    <label className={`dropzone ${file ? 'has-file' : ''}`}>
      <input type="file" accept="video/*" disabled={uploading} onChange={e => setFile(e.target.files?.[0] || null)}/>
      {file ? <><CircleCheck size={38}/><strong>{file.name}</strong><span>{(file.size/1024/1024).toFixed(1)} MB · Ready to understand</span><button className="remove" onClick={e => {e.preventDefault();setFile(null)}}><X size={15}/> Remove</button></> : <><div className="upload-icon"><UploadCloud/></div><strong>Drop your cooking video here</strong><span>or click to browse · MP4, MOV or WebM · up to 500 MB</span></>}
    </label>
    <div className="field"><label><Languages size={17}/> What language is spoken?</label><select value={language} onChange={e => setLanguage(e.target.value)}><option>Hindi + English</option><option>Hindi</option><option>English</option><option>Telugu</option><option>Tamil</option><option>Bengali</option><option>Marathi</option><option>Punjabi</option></select></div>
    <div className="privacy"><span>♡</span><p><strong>Your family memory stays yours.</strong><br/>The video is used only to create this recipe.</p></div>
    {uploading && <div className="upload-progress" role="status" aria-live="polite">
      <div className="upload-food" aria-hidden="true"><span>🥕</span><span>🍅</span><span>🥣</span><span>🌶️</span><span>🍲</span></div>
      <div className="upload-progress-copy"><strong>Adding your memory to the kitchen…</strong><b>{uploadProgress}%</b></div>
      <div className="upload-progress-track"><i style={{ width: `${uploadProgress}%` }}><span>🥄</span></i></div>
      <small>{uploadProgress < 100 ? 'Uploading securely — please keep this page open' : 'Upload complete! Preparing your recipe…'}</small>
    </div>}
    {uploadError && <div className="upload-error">{uploadError}</div>}
    <button className="primary full" disabled={!file || uploading} onClick={onStart}>{uploading ? `Uploading ${uploadProgress}%` : 'Understand this recipe'} <Sparkles size={18}/></button>
  </section>;
}

function Processing({progress, status, error, onBack}) { return <section className="processing"><div className="processing-orbit"><div className="orbit one"/><div className="orbit two"/><ChefHat size={44}/></div><span className="eyebrow">ANDAAZ IS WATCHING CLOSELY</span><h1>{error ? 'We could not finish this recipe.' : status}</h1><p>{error || 'Amazon Nova is bringing together the cook’s words, gestures and visual cues.'}</p>{!error && <><div className="progress"><i style={{width:`${progress}%`}}/></div><strong>{progress}%</strong><div className="processing-stages"><span className={progress > 15 ? 'done':''}><Check/> Speech</span><span className={progress > 42 ? 'done':''}><Check/> Ingredients</span><span className={progress > 70 ? 'done':''}><Check/> Visual cues</span><span className={progress === 100 ? 'done':''}><Check/> Recipe</span></div><small>Please keep this page open. A real video analysis may take several minutes.</small></>}{error && <button className="primary" onClick={onBack}>Try another video</button>}</section>; }

function Recipe({recipe, videoUrl, language, checked, setChecked, onCook, onBack}) {
  const toggle = i => setChecked(c => c.includes(i) ? c.filter(x => x !== i) : [...c, i]);
  return <section className="page recipe-page"><button className="back" onClick={onBack}><ArrowLeft size={17}/> New video</button><div className="recipe-title"><div><span className="eyebrow"><CircleCheck size={16}/> RECIPE PRESERVED</span><h1>{recipe.title}</h1><p>{recipe.subtitle}</p></div><div className="recipe-title-actions"><button className="secondary" onClick={()=>downloadRecipePdf(recipe, videoUrl)}><Download size={18}/> Download PDF</button><button className="primary" onClick={onCook}>Start cooking <ChefHat size={18}/></button></div></div>
    <div className="recipe-meta"><span><Clock3/> {recipe.time}</span><span><ChefHat/> {recipe.servings} servings</span><span><Flame/> {recipe.difficulty}</span><span><Languages/> {language}</span></div>
    <div className="recipe-layout"><aside className="ingredients"><h2>What you’ll need</h2><p>Tap as you gather each ingredient. ✦ means visually estimated.</p>{recipe.ingredients.map((item,i) => <button key={item.name} onClick={() => toggle(i)} className={checked.includes(i)?'checked':''}><span className="check-box">{checked.includes(i)&&<Check/>}</span><span className="ingredient-copy"><strong>{item.name}{item.estimated ? ' ✦' : ''}</strong><small>{item.spoken}</small><small>Ratio: {item.ratio}</small></span><em>{item.measure}</em></button>)}</aside>
      <div className="method"><h2>The method</h2><p>Built from what was said—and what was shown.</p>{recipe.steps.map((s,i)=><article className="method-step" key={s.title}><div className="step-no">{i+1}</div><div><div className="step-top"><h3>{s.title}</h3><span><Clock3/> {s.time}</span></div><p>{s.text}</p><div className="visual-cue"><Camera size={17}/><span><strong>Watch for this</strong>{s.cue}</span></div></div></article>)}</div>
    </div><div className="bottom-cta"><div><strong>Ready to recreate the memory?</strong><span>Cook one step at a time with visual checkpoints.</span></div><button className="primary" onClick={onCook}>Enter cook-along mode <ArrowRight/></button></div>
  </section>;
}

const clockToSeconds = value => {
  const parts = value.split(':').map(Number);
  return parts.length === 3 ? parts[0] * 3600 + parts[1] * 60 + parts[2] : parts[0] * 60 + parts[1];
};
const timeRange = value => {
  const matches = String(value || '').match(/\d{1,2}(?::\d{1,2}){1,2}/g);
  if (!matches?.length) return null;
  const start = clockToSeconds(matches[0]);
  const end = matches[1] ? clockToSeconds(matches[1]) : null;
  return { start, end: end != null && end > start ? end : null };
};
const durationFromText = value => {
  const text = String(value || '').toLowerCase();
  const range = timeRange(text);
  if (range?.end) return range.end - range.start;
  let seconds = 0;
  const hours = text.match(/([\d.]+)\s*(?:hours?|hrs?|hr)\b/);
  const minutes = text.match(/([\d.]+)\s*(?:minutes?|mins?|min)\b/);
  const secs = text.match(/([\d.]+)\s*(?:seconds?|secs?|sec)\b/);
  if (hours) seconds += Number(hours[1]) * 3600;
  if (minutes) seconds += Number(minutes[1]) * 60;
  if (secs) seconds += Number(secs[1]);
  if (!seconds && /^\s*\d+(?::\d+){1,2}\s*$/.test(text)) seconds = clockToSeconds(text.trim());
  return Math.max(0, Math.round(seconds));
};
const formatClock = total => {
  const safe = Math.max(0, Math.round(total || 0));
  const hours = Math.floor(safe / 3600), minutes = Math.floor((safe % 3600) / 60), seconds = safe % 60;
  return hours ? `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}` : `${minutes}:${String(seconds).padStart(2, '0')}`;
};

function Cook({recipe,videoUrl,activeStep,setActiveStep,playing,setPlaying,onExit,onCompare}) {
  const videoRef = useRef(null);
  const step = recipe.steps[activeStep];
  const segment = useMemo(() => timeRange(step.time), [step.time]);
  const recipeSeconds = durationFromText(recipe.time);
  const stepSeconds = durationFromText(step.time) || (recipeSeconds ? Math.round(recipeSeconds / recipe.steps.length) : 0);
  const [remaining, setRemaining] = useState(stepSeconds);
  const [timerRunning, setTimerRunning] = useState(false);
  const [videoTime, setVideoTime] = useState(segment?.start || 0);
  useEffect(() => {
    setRemaining(stepSeconds); setTimerRunning(false); setPlaying(false);
    if (videoRef.current && segment) videoRef.current.currentTime = segment.start;
  }, [activeStep, stepSeconds, segment?.start]);
  useEffect(() => {
    if (!timerRunning || remaining <= 0) return;
    const tick = setInterval(() => setRemaining(value => {
      if (value <= 1) { setTimerRunning(false); return 0; }
      return value - 1;
    }), 1000);
    return () => clearInterval(tick);
  }, [timerRunning, remaining]);
  const toggleVideo = async () => {
    const video = videoRef.current;
    if (!video || !videoUrl) return;
    if (video.paused) {
      if (segment?.end && (video.currentTime < segment.start || video.currentTime >= segment.end)) video.currentTime = segment.start;
      try { await video.play(); setPlaying(true); } catch { setPlaying(false); }
    } else { video.pause(); setPlaying(false); }
  };
  const updateVideoTime = () => {
    const video = videoRef.current;
    if (!video) return;
    setVideoTime(video.currentTime);
    if (segment?.end && video.currentTime >= segment.end) {
      video.pause(); video.currentTime = segment.end; setPlaying(false);
    }
  };
  const resetTimer = () => { setRemaining(stepSeconds); setTimerRunning(false); };
  return <section className="cook"><div className="cook-top"><button className="back" onClick={onExit}><ArrowLeft/> Exit cook-along</button><span>Step {activeStep+1} of {recipe.steps.length}</span></div><div className="cook-progress">{recipe.steps.map((_,i)=><i key={i} className={i<=activeStep?'active':''}/>)}</div>
    <div className="cook-grid"><div className="cook-video">{videoUrl ? <video ref={videoRef} src={videoUrl} preload="metadata" playsInline onClick={toggleVideo} onPlay={()=>setPlaying(true)} onPause={()=>setPlaying(false)} onTimeUpdate={updateVideoTime} onEnded={()=>setPlaying(false)}/> : <div className="cook-art"><span className="pan">◡</span><span className="ingredients-art">✦ ✦</span></div>}<button className="video-control" onClick={toggleVideo} disabled={!videoUrl}>{playing?<Pause fill="currentColor"/>:<Play fill="currentColor"/>}</button><span className="timestamp">{formatClock(videoTime)}{segment?.end ? ` — ${formatClock(segment.end)}` : ''}</span></div>
      <div className="cook-instruction"><span className="eyebrow">STEP {activeStep+1}</span><h1>{step.title}</h1><p>{step.text}</p><div className="cook-cue"><Camera/><div><strong>This is your checkpoint</strong><p>{step.cue}</p></div></div><div className={`timer ${remaining === 0 ? 'timer-done' : ''}`}><Clock3/><span><strong>{stepSeconds ? formatClock(remaining) : step.time}</strong>{remaining === 0 ? 'step timer complete' : `recipe time · ${step.time}`}</span><div className="timer-actions"><button disabled={!stepSeconds || remaining === 0} onClick={()=>setTimerRunning(value=>!value)}>{timerRunning ? 'Pause timer' : remaining === 0 ? 'Completed' : 'Start timer'}</button><button className="timer-reset" disabled={!stepSeconds} onClick={resetTimer}><RotateCcw size={15}/></button></div></div></div></div>
    <div className="cook-actions"><button className="secondary" disabled={activeStep===0} onClick={()=>setActiveStep(x=>x-1)}><ArrowLeft/> Previous</button>{activeStep<recipe.steps.length-1?<button className="primary" onClick={()=>setActiveStep(x=>x+1)}>Done, next step <ArrowRight/></button>:<button className="primary" onClick={onCompare}>Dish is ready <Camera/></button>}</div>
    <button className="help"><MessageCircle/> Ask Andaaz</button>
  </section>;
}

const captureVideoFrame = videoUrl => new Promise(resolve => {
  if (!videoUrl) return resolve(null);
  const video = document.createElement('video');
  video.src = videoUrl; video.muted = true; video.preload = 'metadata';
  const finish = value => { video.removeAttribute('src'); video.load(); resolve(value); };
  video.onerror = () => finish(null);
  video.onloadedmetadata = () => { video.currentTime = Math.max(0, video.duration * .88); };
  video.onseeked = () => {
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 1200; canvas.height = 700;
      const context = canvas.getContext('2d');
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      finish(canvas.toDataURL('image/jpeg', .86));
    } catch { finish(null); }
  };
});

const pdfTheme = title => {
  const value = String(title || '').toLowerCase();
  if (/salad|greens|vegetable/.test(value)) return { sky:[134,177,216], peach:[255,213,174], accent:[65,143,101], ink:[43,49,43] };
  if (/dal|lentil|chana/.test(value)) return { sky:[222,169,54], peach:[250,218,151], accent:[174,65,36], ink:[53,43,29] };
  if (/paneer|curry|masala|tomato/.test(value)) return { sky:[184,74,44], peach:[244,195,139], accent:[92,119,76], ink:[50,39,31] };
  if (/rice|biryani|pulao/.test(value)) return { sky:[225,142,48], peach:[251,220,157], accent:[67,116,75], ink:[48,41,31] };
  if (/sweet|halwa|kheer|dessert|cake/.test(value)) return { sky:[205,129,139], peach:[252,217,201], accent:[145,72,87], ink:[57,40,45] };
  return { sky:[122,159,187], peach:[246,204,166], accent:[173,63,36], ink:[45,38,31] };
};

const spiceColour = name => {
  const value = String(name || '').toLowerCase();
  if (/turmeric|haldi|saffron/.test(value)) return [222,159,32];
  if (/chilli|paprika|tomato/.test(value)) return [184,59,34];
  if (/coriander|mint|leaf|spinach/.test(value)) return [82,125,69];
  if (/pepper|clove|cardamom|cinnamon|cumin|garam/.test(value)) return [104,67,43];
  return [194,128,55];
};

async function downloadRecipePdf(recipe, videoUrl, dishPhoto = null) {
  const heroPhoto = dishPhoto || await captureVideoFrame(videoUrl);
  const theme = pdfTheme(recipe.title);
  const pdf = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageW = 210, pageH = 297, margin = 18;
  const setColour = colour => pdf.setFillColor(...colour);
  const notebook = (heading, kicker) => {
    setColour([255,249,223]); pdf.rect(0,0,pageW,pageH,'F');
    setColour(theme.sky); pdf.circle(195,8,55,'F');
    setColour(theme.peach); pdf.circle(8,4,40,'F');
    pdf.setDrawColor(114,190,191); pdf.setLineWidth(.25);
    for (let line = 55; line < 282; line += 8) pdf.line(13,line,197,line);
    pdf.setDrawColor(225,100,94); pdf.setLineWidth(.5); pdf.line(24,47,24,282);
    pdf.setTextColor(...theme.accent); pdf.setFont('helvetica','bold'); pdf.setFontSize(9); pdf.text(kicker.toUpperCase(),margin,22);
    pdf.setTextColor(...theme.ink); pdf.setFont('helvetica','bold'); pdf.setFontSize(25); pdf.text(heading,margin,37);
  };
  const footer = () => {
    pdf.setTextColor(105,91,75); pdf.setFont('helvetica','normal'); pdf.setFontSize(7.5);
    pdf.text('ANDAAZ · FAMILY RECIPES, PRESERVED',margin,291);
    pdf.text(String(pdf.getCurrentPageInfo().pageNumber),190,291,{align:'right'});
  };

  // Cover - dynamic colours and an actual frame from the uploaded cooking video.
  setColour(theme.sky); pdf.rect(0,0,pageW,pageH,'F');
  setColour(theme.peach); pdf.ellipse(56,26,86,34,'F'); pdf.ellipse(162,61,79,43,'F'); pdf.ellipse(62,274,92,39,'F');
  setColour([255,246,215]); pdf.roundedRect(15,48,180,226,4,4,'F');
  pdf.setTextColor(...theme.accent); pdf.setFont('helvetica','bold'); pdf.setFontSize(9); pdf.text('A FAMILY RECIPE, PRESERVED',25,67);
  pdf.setTextColor(...theme.ink); pdf.setFont('helvetica','bold'); pdf.setFontSize(29);
  const titleLines = pdf.splitTextToSize(String(recipe.title).toUpperCase(),150);
  pdf.text(titleLines,25,84); const titleBottom = 84 + titleLines.length * 10;
  pdf.setFont('helvetica','normal'); pdf.setFontSize(10); pdf.setTextColor(91,77,64);
  pdf.text(`${recipe.time}   ·   ${recipe.servings} servings   ·   ${recipe.difficulty}`,25,titleBottom+7);
  if (heroPhoto) {
    setColour([255,255,255]); pdf.roundedRect(37,titleBottom+17,140,91,2,2,'F');
    try {
      const type = heroPhoto.startsWith('data:image/png') ? 'PNG' : 'JPEG';
      pdf.addImage(heroPhoto,type,42,titleBottom+22,130,70,undefined,'FAST');
      pdf.setTextColor(112,96,80); pdf.setFontSize(8); pdf.text('A moment from the original family video',45,titleBottom+101);
    } catch {}
  }
  // Dish-specific spice bowls make each cover change with the extracted recipe.
  recipe.ingredients.slice(0,5).forEach((item,index) => {
    const x = 35 + index * 30, y = 248 + (index%2)*5;
    setColour([218,191,150]); pdf.ellipse(x,y,12,5,'F'); setColour(spiceColour(item.name)); pdf.ellipse(x,y-2,10,4,'F');
  });
  pdf.setTextColor(...theme.ink); pdf.setFont('helvetica','bold'); pdf.setFontSize(11); pdf.text('Made with memory, measured with andaaz.',25,267);
  footer();

  // Ingredient notebook pages.
  pdf.addPage(); notebook('Ingredients','Gather the flavours');
  let y = 64;
  recipe.ingredients.forEach((item,index) => {
    const nameLines = pdf.splitTextToSize(`${index+1}. ${item.name}`,105);
    const detail = `${item.measure || 'To taste'}${item.ratio ? `  ·  Ratio ${item.ratio}` : ''}`;
    const detailLines = pdf.splitTextToSize(detail,125);
    const needed = Math.max(16, nameLines.length*5 + detailLines.length*4 + 8);
    if (y + needed > 278) { footer(); pdf.addPage(); notebook('Ingredients continued','Gather the flavours'); y=64; }
    const colour = spiceColour(item.name);
    setColour([219,194,158]); pdf.ellipse(36,y+3,9,4,'F'); setColour(colour); pdf.ellipse(36,y+1.5,7.5,3,'F');
    pdf.setTextColor(...theme.ink); pdf.setFont('helvetica','bold'); pdf.setFontSize(10.5); pdf.text(nameLines,50,y);
    pdf.setFont('helvetica','normal'); pdf.setFontSize(8.5); pdf.setTextColor(93,78,65); pdf.text(detailLines,50,y+nameLines.length*5+1);
    if (item.spoken) { pdf.setFont('helvetica','italic'); pdf.setFontSize(7.5); pdf.text(pdf.splitTextToSize(`From the video: ${item.spoken}`,130),50,y+nameLines.length*5+detailLines.length*4+3); }
    y += needed;
  });
  footer();

  // Direction notebook pages with checkpoints.
  pdf.addPage(); notebook('Directions','Cook it like they did'); y=64;
  recipe.steps.forEach((step,index) => {
    const instruction = pdf.splitTextToSize(step.text || '',148);
    const cue = pdf.splitTextToSize(`Watch for: ${step.cue || 'Follow the visible texture and colour.'}`,142);
    const needed = 18 + instruction.length*4.7 + cue.length*4 + 8;
    if (y + needed > 278) { footer(); pdf.addPage(); notebook('Directions continued','Cook it like they did'); y=64; }
    setColour(theme.accent); pdf.circle(34,y-2,7,'F'); pdf.setTextColor(255,255,255); pdf.setFont('helvetica','bold'); pdf.setFontSize(10); pdf.text(String(index+1),34,y+1,{align:'center'});
    pdf.setTextColor(...theme.ink); pdf.setFont('helvetica','bold'); pdf.setFontSize(12); pdf.text(step.title || `Step ${index+1}`,46,y);
    pdf.setFont('helvetica','normal'); pdf.setFontSize(8); pdf.setTextColor(...theme.accent); pdf.text(step.time || '',190,y,{align:'right'});
    pdf.setTextColor(71,61,52); pdf.setFontSize(9.5); pdf.text(instruction,46,y+8);
    const cueY = y+11+instruction.length*4.7; setColour([236,239,220]); pdf.roundedRect(43,cueY-4,150,cue.length*4+7,2,2,'F');
    pdf.setTextColor(71,99,72); pdf.setFontSize(8); pdf.text(cue,48,cueY);
    y += needed;
  });
  footer();
  const safeTitle = String(recipe.title).replace(/[^a-z0-9]+/gi,'-').replace(/^-|-$/g,'');
  pdf.save(`Andaaz-${safeTitle || 'Family-Recipe'}.pdf`);
}

function Compare({recipe,videoUrl,onAgain,onHome}) {
  const [dishPhoto, setDishPhoto] = useState(null);
  const choosePhoto = event => {
    const selected = event.target.files?.[0];
    if (!selected) return;
    const reader = new FileReader();
    reader.onload = () => setDishPhoto(reader.result);
    reader.readAsDataURL(selected);
  };
  const downloadRecipe = () => downloadRecipePdf(recipe,videoUrl,dishPhoto);
  return <section className="compare page"><span className="eyebrow"><Sparkles/> THE MEMORY LIVES ON</span><h1>You made it your own.</h1><p>Recipes aren’t about perfect copies—they’re about carrying the feeling forward.</p><div className="comparison"><div className="compare-card original"><span>FROM THE VIDEO</span><div className="dish">◉</div><strong>Maa’s andaaz</strong></div><div className="match"><Sparkles/><strong>Beautiful match</strong><span>Colour · texture · consistency</span></div><label className="compare-card yours"><input type="file" accept="image/*" onChange={choosePhoto}/><span>YOUR DISH</span>{dishPhoto ? <img className="dish-preview" src={dishPhoto} alt="Your finished dish"/> : <div className="camera-upload"><Camera/><small>Add your final photo</small></div>}<strong>Your andaaz</strong></label></div><div className="memory-download"><div><strong>Keep this recipe forever</strong><span>Download the photo, method, two measurement forms and ratios as a PDF.</span></div><button className="primary" onClick={downloadRecipe}><Download/> Download recipe PDF</button></div><div className="compare-actions"><button className="secondary" onClick={onAgain}><RotateCcw/> Cook again</button><button className="secondary" onClick={onHome}>Preserve another recipe <Plus/></button></div></section>;
}

createRoot(document.getElementById('root')).render(<App/>);
