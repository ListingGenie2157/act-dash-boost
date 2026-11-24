import { useEffect, useRef, type CSSProperties } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { initLanding } from './landing/initLanding';
import './landing/landing.css';

type CSSVars = CSSProperties & Record<`--${string}`, string>;

/**
 * Homepage, "the climb". Markup ported from .impeccable/sketches/climb-coach.html;
 * the demos and animations live in ./landing/initLanding.ts.
 */
const LandingPage = () => {
  const navigate = useNavigate();
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) navigate('/dashboard', { replace: true });
    });
  }, [navigate]);

  useEffect(() => {
    if (!rootRef.current) return;
    return initLanding(rootRef.current);
  }, []);

  return (
    <div className="lp" ref={rootRef}>
      <header className="hero">
        <svg className="ridges" viewBox="0 0 1440 380" preserveAspectRatio="none" aria-hidden="true">
          <circle className="sun" cx="1130" cy="120" r="54" fill="#FF6B1A" opacity=".9"/>
          <g data-depth=".06"><path d="M0 210 C120 165 220 112 330 130 C430 148 500 82 610 72 C720 62 790 140 900 132 C1010 124 1090 52 1200 62 C1300 72 1370 132 1440 124 L1440 380 L0 380Z" fill="#C9D6EA"/></g>
          <g data-depth=".13"><path d="M0 255 C140 215 240 192 360 208 C480 224 560 162 680 168 C800 174 880 236 1000 226 C1120 216 1200 164 1320 174 C1390 180 1420 194 1440 198 L1440 380 L0 380Z" fill="#A9BEDC"/></g>
          <g data-depth=".22"><path d="M0 298 C160 276 300 246 420 260 C540 274 640 298 780 288 C920 278 1040 246 1160 258 C1280 270 1380 288 1440 284 L1440 380 L0 380Z" fill="#8FA8CF"/></g>
          <g data-depth="0"><path d="M0 340 C200 328 360 310 520 320 C680 330 820 350 980 342 C1140 334 1300 318 1440 324 L1440 382 L0 382Z" fill="#18264A"/></g>
        </svg>
      
        <div className="wrap">
          <nav className="topnav" aria-label="Main">
            <Link className="logo" to="/" aria-label="Preppit home">
              <svg viewBox="0 0 26 26" aria-hidden="true"><path d="M2 23 L10 8 L14 14 L17 10 L24 23 Z" fill="#18264A"/><circle cx="18" cy="5" r="3" fill="#FF6B1A"/></svg>
              preppit
            </Link>
            <div className="nav-r">
              <Link className="login" to="/login">Log in</Link>
              <Link className="btn btn-go" to="/pricing">Start free trial</Link>
            </div>
          </nav>
      
          <div className="hero-grid">
            <div>
              <h1>Knowing the material isn’t the same as finishing the section.</h1>
              <p className="lede">Preppit teaches every skill on the ACT, then coaches the part most prep skips: <strong>pacing</strong>. A coach named Ledge rides along in practice tests and nudges your teen to move on, until moving on is a habit.</p>
              <div className="cta-row">
                <Link className="btn btn-go" to="/pricing">Start your 7-day free trial</Link>
                <a className="btn btn-line" href="#ledge">Meet Ledge</a>
              </div>
              <p className="fine">Every plan starts with 7 days free. Cancel before the trial ends and you won’t be charged.</p>
            </div>
      
            <div className="demo" id="demo" aria-label="Try a practice question with Ledge">
              <div className="demo-top">
                <div className="seg" role="group" aria-label="Practice mode">
                  <button type="button" data-mode="coached" aria-pressed="true">Coached</button>
                  <button type="button" data-mode="timed" aria-pressed="false">Timed, like test day</button>
                </div>
                <div className="clockbox"><b id="clock">0:00</b><span id="clockLbl">on this question</span></div>
              </div>
              <div className="pace" aria-hidden="true"><i id="paceBar"></i></div>
              <div className="q-stage" id="stage"></div>
              <div className="demo-foot">
                <button className="flag" id="flagBtn" type="button">Flag it and move on</button>
              </div>
              <div className="ledge-host" id="heroLedge">
                <div className="bubble" role="status" aria-live="polite"><small>Ledge</small><span className="txt"></span></div>
              </div>
              <p className="demo-note">Demo clock runs 4× fast.</p>
            </div>
          </div>
        </div>
      </header>
      
      <section className="why" id="why">
        <div className="wrap">
          <h2>A few points on the ACT can change where your teen goes, and what it costs.</h2>
          <p className="intro">Colleges and scholarship programs still use ACT scores, and many of the lines they draw come down to a few points. Those are the same few points a student gives away by stalling on one question.</p>
          <div className="climb" id="climb" aria-hidden="true">
            <svg viewBox="0 0 1200 200">
              <path d="M0 200 L0 186 L14 184 L160 166 L320 141 L470 128 L629 102 L780 88 L937 63 L1080 50 L1200 32 L1200 200Z" fill="#223463"/>
              <path className="crest" pathLength="1" d="M0 186 L14 184 L160 166 L320 141 L470 128 L629 102 L780 88 L937 63 L1080 50 L1200 32" fill="none" stroke="#FF6B1A" strokeWidth="3" strokeLinecap="round"/>
              <g className="pin"><path d="M14 184V138" stroke="#C9D5EA" strokeWidth="3"/><path d="M15 138 L40 147 L15 156Z" fill="#FF6B1A"/></g><g className="pin"><path d="M320 141V95" stroke="#C9D5EA" strokeWidth="3"/><path d="M321 95 L346 104 L321 113Z" fill="#FF6B1A"/></g><g className="pin"><path d="M629 102V56" stroke="#C9D5EA" strokeWidth="3"/><path d="M630 56 L655 65 L630 74Z" fill="#FF6B1A"/></g><g className="pin"><path d="M937 63V17" stroke="#C9D5EA" strokeWidth="3"/><path d="M938 17 L963 26 L938 35Z" fill="#FF6B1A"/></g>
      </svg>
          </div>
          <div className="reasons">
            <div><h3>Scholarships</h3><p>Many flagship universities publish automatic merit awards by ACT score, renewable for four years. State programs set hard cutoffs too: Louisiana’s TOPS steps up at a 23 and again at a 27.</p></div>
            <div><h3>Admission</h3><p>Test-optional admission isn’t the same as test-optional scholarships. Many schools that admit without scores still use them for merit aid, and some selective colleges require scores again.</p></div>
            <div><h3>Honors and placement</h3><p>Some colleges use ACT scores to invite students into honors programs or to place them in courses, which can mean skipping a class that doesn’t count toward a degree.</p></div>
            <div><h3>More choices</h3><p>A good score keeps more schools on the list when it’s time to apply, so your teen picks where to go instead of the score picking for them.</p></div>
          </div>
          <div className="explore" id="explore">
            <div className="ex-left">
              <h3>See what a few points can be worth</h3>
              <label className="ex-label" htmlFor="exScore">ACT composite</label>
              <div className="ex-score"><b id="exNum">24</b><span id="exPct"></span></div>
              <input type="range" id="exScore" min="18" max="36" step="1" defaultValue={24} />
              <div className="ex-steps" id="exSteps" aria-hidden="true"></div>
            </div>
            <div className="ex-right" aria-live="polite">
              <small id="exBand"></small>
              <div className="ex-amt" id="exAmt"></div>
              <div className="ex-four" id="exFour"></div>
              <p id="exText"></p>
            </div>
            <p className="ex-note">Typical automatic merit awards for out-of-state students at public flagship universities that publish score tiers. Real awards depend on the school, GPA and residency, and change every year, so check each school’s financial aid page. Most students who retake the ACT raise their composite, according to ACT, and a point or two can move them up a tier.</p>
          </div>
          <p className="why-note">Requirements vary by college and state. Check the schools and scholarships your teen is considering.</p>
        </div>
      </section>
      
      <section className="kit" id="features">
        <div className="wrap">
          <h2>Most students don’t run out of knowledge. They run out of time.</h2>
          <p className="intro">So Preppit teaches both: every skill the ACT tests, and how to get through a section without stalling on one question.</p>
          <div className="kit-grid">
      
            <div className="feat big" id="fCoach">
              <div>
                <h3>Coach Mode builds the voice in their head</h3>
                <p>Ledge rides along in coached practice and says what a good tutor would over your teen’s shoulder: that’s long enough, flag it, take the easy ones first. Then they switch to Timed, Ledge goes silent, and they find out whether the habit holds on its own.</p>
                <a className="flink" href="#ledge">Hear what Ledge says</a>
              </div>
              <div className="fviz cviz" aria-hidden="true">
                <div className="cv-top"><span className="cv-mode" id="cvMode">Coached</span><b id="cvClock">0:40</b></div>
                <div className="cv-pace"><i id="cvPace"></i></div>
                <div className="cv-q" id="cvQ"><small>Math, question 14 of 45</small><span></span><span></span><span className="s"></span></div>
                <div className="cv-goat" id="cvGoat"></div>
                <div className="cv-say" id="cvSay">Over a minute on this one. Flag it and move on.</div>
                <div className="cv-think" id="cvThink"><small>Your teen, thinking</small>Over a minute. Flag it, move on.</div>
                <span className="cv-flag" id="cvFlag">Flag it and move on</span>
              </div>
            </div>
      
            <div className="feat" id="fLesson">
              <div>
                <h3>119 lessons with guided practice</h3>
                <p>Each one teaches the rule, walks through an example step by step, points out the traps the ACT sets, then hands over practice and a 10-question check.</p>
              </div>
              <div className="fviz lviz" aria-hidden="true">
                <div className="lbar" id="lBar"><i></i><i></i><i></i><i></i><i></i></div>
                <div className="lcard" id="lCard"><b></b><p></p></div>
                <small className="lcount" id="lCount">Step 1 of 5</small>
              </div>
            </div>
      
            <div className="feat" id="fPace">
              <div>
                <h3>Pacing Lab</h3>
                <p>Timed drills that build speed on purpose, in four run styles, plus full sections on the real Enhanced ACT clock.</p>
              </div>
              <div className="fviz pviz" aria-hidden="true">
                <div className="pchips" id="pChips"><span>Sprint</span><span>Marathon</span><span>Pomodoro</span><span>Random Mix</span></div>
                <div className="pticks" id="pTicks"></div>
                <small className="pcap" id="pCap"></small>
              </div>
            </div>
      
            <div className="feat" id="fCalc">
              <div>
                <h3>Calculator hacks</h3>
                <p>15 lessons on TI-84 and Desmos shortcuts that are allowed on the ACT, practiced on a built-in calculator, then under a timer.</p>
              </div>
              <div className="fviz calcviz" aria-hidden="true">
                <div className="crow"><i style={{background:'#FF6B1A'}}></i><span id="cE1"></span></div>
                <div className="crow"><i style={{background:'#18264A'}}></i><span id="cE2"></span></div>
                <svg viewBox="0 0 240 140" className="cgraph">
                  <g stroke="#DCE5F1" strokeWidth="1">
                    <path d="M20 10V130M46.25 10V130M72.5 10V130M98.75 10V130M125 10V130M151.25 10V130M177.5 10V130M203.75 10V130M230 10V130"/>
                    <path d="M20 26.4H230M20 53.6H230M20 80.9H230M20 108.2H230"/>
                  </g>
                  <path d="M20 86.4H230M20 10V130" stroke="#8FA8CF" strokeWidth="1.5"/>
                  <path id="cL1" d="M20 124.5L203.75 10" stroke="#FF6B1A" strokeWidth="3" strokeLinecap="round" fill="none" pathLength="1"/>
                  <path id="cL2" d="M20 26.4H230" stroke="#18264A" strokeWidth="3" strokeLinecap="round" fill="none" pathLength="1"/>
                  <g id="cPt"><circle cx="177.5" cy="26.4" r="6" fill="#fff" stroke="#18264A" strokeWidth="2.5"/><rect x="142" y="34" width="70" height="22" rx="6" fill="#18264A"/><text x="177" y="49.5" textAnchor="middle" fill="#fff" fontSize="12" fontWeight="700" fontFamily="Atkinson Hyperlegible, sans-serif">x = 6</text></g>
                </svg>
                <small className="ccap">From the lesson “Graph Both Sides: Skip Solving Equations”</small>
              </div>
            </div>
      
            <div className="feat" id="fTutor">
              <div>
                <h3>An AI tutor that teaches, not tells</h3>
                <p>It knows the question, skill and section your teen is on. It explains and asks questions back, but never gives the answer to the question in front of them.</p>
              </div>
              <div className="fviz tviz" aria-hidden="true">
                <div className="tmsg me" id="tMe"></div>
                <div className="tmsg ai" id="tAi"><span className="dots"><i></i><i></i><i></i></span><span className="tt"></span></div>
              </div>
            </div>
      
            <div className="feat wide" id="fAdhd">
              <div>
                <h3>Tools for ADHD, inside the test</h3>
                <p>Bail and bank, two passes, chunk timers, a live streak, miss tagging and planned breaks. They help any student who loses time, and a student with ADHD often needs them.</p>
                <a className="flink" href="#tools">See each one work</a>
              </div>
              <div className="fviz aviz" aria-hidden="true" id="aPills">
                <span>Bail and bank</span><span>Two passes</span><span>Chunk timer</span><span>Live streak</span><span>Why did I miss it?</span><span>Planned breaks</span>
              </div>
            </div>
      
          </div>
        </div>
      </section>
      
      <section className="says" id="ledge">
        <div className="wrap">
          <h2>Ledge coaches the habit, never the answer.</h2>
          <p className="intro">Ledge rides along in every coached drill and practice test. He watches the same things a good tutor would, like time on the question, time left in the section and which pass they’re on, and speaks up at the moment it matters. He isn’t perfect either. He drifts off now and then, catches himself and laughs about it, then nudges your teen back on track. Tap a moment to hear what he says.</p>
          <div className="says-grid">
            <div className="moments" id="moments"></div>
            <div className="stage2" id="stage2">
              <div className="mini-bar"><div><b id="m2sec">Math</b><small id="m2q">Question 18 of 45</small></div><div style={{textAlign:'right'}}><em id="m2clock">31:40</em><small id="m2what">left in section</small></div></div>
              <div className="ledge-host" id="saysLedge">
                <div className="bubble show" role="status" aria-live="polite"><small>Ledge</small><span className="txt"></span></div>
              </div>
            </div>
          </div>
          <div className="never">
            <p><b>He never gives the answer.</b>Not the letter, not a hint about the question in front of them. He coaches what to do, not what to pick.</p>
            <p><b>That’s why he can stay for the whole test.</b>Because he never helps with the content, your teen’s practice scores stay honest.</p>
            <p><b>He goes quiet on purpose.</b>Switch a practice test to Timed and Ledge says nothing at all. It’s a true rehearsal for test day.</p>
          </div>
        </div>
      </section>
      
      <section className="tools" id="tools">
        <div className="wrap">
          <h2>The ADHD tools are built into the test, not bolted on.</h2>
          <p className="intro">They live inside a real timed section, right where a distracted or stuck student needs them. Watch each one work.</p>
          <div className="tools-grid">
            <div className="tool-list" id="toolList">
              <button type="button" className="tool" data-t="bail" aria-pressed="true"><h3>Bail and bank</h3><p>One tap to skip a stuck question and save it for later.</p><i className="tbar"></i></button>
              <button type="button" className="tool" data-t="twopass" aria-pressed="false"><h3>Two passes</h3><p>Easy ones first, then back for the flagged ones.</p><i className="tbar"></i></button>
              <button type="button" className="tool" data-t="chunk" aria-pressed="false"><h3>Chunk timer</h3><p>A long section, cut into short stretches.</p><i className="tbar"></i></button>
              <button type="button" className="tool" data-t="streak" aria-pressed="false"><h3>Live streak</h3><p>A little momentum keeps a busy brain in the game.</p><i className="tbar"></i></button>
              <button type="button" className="tool" data-t="reason" aria-pressed="false"><h3>Why did I miss it?</h3><p>One tap after a miss shows the pattern over time.</p><i className="tbar"></i></button>
              <button type="button" className="tool" data-t="break" aria-pressed="false"><h3>Planned breaks</h3><p>Focus resets before it runs out.</p><i className="tbar"></i></button>
            </div>
            <div className="mock focus" id="mock" aria-hidden="true">
              <div className="m-top"><div><b>Reading</b><div style={{fontSize:'13px',color:'var(--ink-soft)'}}>Question 7 of 36</div></div><em>24:10 left</em></div>
              <div className="m-row">
                <div className="chunks" data-tool="chunk" id="chunks"><i className="done"></i><i className="now"><b></b></i><i></i><i></i></div>
                <span className="pill" data-tool="twopass" id="passPill">Pass 1 of 2</span>
                <span className="pill" data-tool="streak" id="streakPill"><span id="streakN">4</span> in a row</span>
              </div>
              <div className="m-body">
                <div className="passage"><h4>Passage II</h4>When the county closed its last branch library in 1962, Mae Holloway bought a retired bread truck for three hundred dollars. She had no plan beyond a feeling that the books should not stop coming. That winter she built shelves that tilted back, so nothing would slide off on the gravel roads…</div>
                <div className="mq" id="mq"><div className="banked" id="banked">Banked for pass 2</div><p>The main purpose of the second paragraph is to:</p><ol><li>A. argue the library should have stayed open</li><li>B. show how Holloway turned the truck into a library</li><li>C. explain why bread trucks were cheap</li><li>D. compare Holloway’s truck with other libraries</li></ol></div>
              </div>
              <div className="m-foot">
                <span className="m-btn" data-tool="bail" id="bailBtn">Bail and bank</span>
                <span className="tags" data-tool="reason" id="tags">Last miss: <span>Careless</span><span className="sel">Time</span><span>Concept</span><span>Trick</span></span>
                <span className="pill" data-tool="break" id="breakPill">Break after this section</span>
              </div>
            </div>
          </div>
        </div>
      </section>
      
      <section className="route">
        <div className="wrap">
          <h2>A plan that knows the test date and rebuilds itself every night.</h2>
          <p className="intro">Tell Preppit the test date and how much time your teen has. It plans every day and adjusts every night.</p>
          <div className="trail" id="trail">
            <div className="trail-line"></div><div className="trail-fill" id="trailFill"></div>
            <div className="stop"><div><span className="when">Day one</span><h3>A diagnostic finds the starting point</h3><p>Quick (about 35 minutes) or thorough. It sorts all 120 skills.</p></div>
              <div className="viz" aria-hidden="true"><div className="dots" id="skillDots"></div><div className="key"><span><i style={{background:'#18264A'}}></i>Solid</span><span><i style={{background:'#8FA8CF'}}></i>Shaky</span><span><i style={{background:'#FF6B1A'}}></i>Needs work</span></div></div></div>
            <div className="stop"><div><span className="when">Every day</span><h3>Short tasks, only where they’re needed</h3><p>Sized to the minutes they have each day.</p></div>
              <div className="viz" aria-hidden="true"><div className="today"><b>Today</b><div className="task"><i></i>Lesson: comma rules<span>12 min</span></div><div className="task"><i></i>Drill: linear equations<span>8 min</span></div><div className="task"><i></i>Review: missed questions<span>10 min</span></div></div></div></div>
            <div className="stop"><div><span className="when">Every night</span><h3>Missed questions come back</h3><p>Days later, then again, until they stick.</p></div>
              <div className="viz" aria-hidden="true"><div className="spaced"><div className="lane"></div><div className="hit h1"><i></i>Missed</div><div className="hit h2"><i></i>Back</div><div className="hit h3"><i></i>Back again</div><div className="hit h4"><i></i>Got it</div></div></div></div>
            <div className="stop"><div><span className="when">21, 14 and 7 days out</span><h3>Full practice tests, real ACT timing</h3><p>Same sections, questions and clock as the Enhanced ACT.</p></div>
              <div className="viz" aria-hidden="true"><div className="secs"><div><span>English</span><i style={{ '--w': '70%' } as CSSVars}></i><em>50 q, 35 min</em></div><div><span>Math</span><i style={{ '--w': '100%' } as CSSVars}></i><em>45 q, 50 min</em></div><div><span>Reading</span><i style={{ '--w': '80%' } as CSSVars}></i><em>36 q, 40 min</em></div><div><span>Science</span><i style={{ '--w': '80%' } as CSSVars}></i><em>40 q, 40 min</em></div></div></div></div>
            <div className="stop"><div><span className="when">Test week</span><h3>Lighter week, then test day</h3><p>Practice in Timed mode, with Ledge silent, shows whether the habits hold.</p></div>
              <div className="viz" aria-hidden="true"><div className="fade"><span style={{ '--o': '1' } as CSSVars}>Flag it and move on.</span><span style={{ '--o': '.55' } as CSSVars}>Flag it…</span><span style={{ '--o': '.22' } as CSSVars}>…</span><em>Test day</em></div></div></div>
          </div>
        </div>
      </section>
      
      <section className="parents">
        <div className="wrap">
          <div className="par-grid">
            <div className="par-copy">
              <h2>You see the progress without having to ask.</h2>
              <p>The parent portal shows what your teen did this week, which skills are moving and how their practice tests went. You don’t need to check on them or nag.</p>
              <h3>Rewards you choose</h3>
              <p>Set your own rewards for streaks or score goals, like picking dinner after a five-day streak. Your teen earns them, and you approve them.</p>
              <h3>Extended time, supported</h3>
              <p>If your teen has 1.5× or 2× extended time, practice tests run on the same clock they’ll get on test day.</p>
            </div>
            <div className="panel" aria-label="Sample parent view">
              <div className="panel-head"><b>This week</b><span>Sample view</span></div>
              <div className="week"><div className="d">M<i></i></div><div className="d">T<i></i></div><div className="d">W<i></i></div><div>T<i></i></div><div className="d">F<i></i></div><div className="d">S<i></i></div><div>S<i></i></div></div>
              <div className="stat-rows">
                <div><span>Tasks finished</span><b>11 of 14</b></div>
                <div><span>Timed sections finished</span><b>3</b></div>
                <div><span>Skills moved up</span><b>Comma rules, Linear equations</b></div>
              </div>
              <div className="reward"><div><small>Reward earned</small>5-day streak: pick Friday dinner</div><button type="button" id="approve">Approve</button></div>
            </div>
          </div>
        </div>
      </section>
      
      <section className="price">
        <div className="wrap">
          <h2>One product, three ways to pay.</h2>
          <div className="plans">
            <div className="plan"><h3>Monthly</h3><div className="amt">$39<span> / month</span></div><p>7 days free, then billed monthly. Cancel anytime.</p></div>
            <div className="plan"><h3>90 days</h3><div className="amt">$89</div><p>7 days free, then paid once. Covers a typical prep season before one test date, and doesn’t renew.</p></div>
            <div className="plan"><h3>12 months</h3><div className="amt">$199</div><p>7 days free, then paid once. For starting early or planning to retest, and doesn’t renew.</p></div>
          </div>
          <p className="incl">Every plan includes everything: Ledge and Coach Mode, all practice tests, the study plan, lessons, the AI tutor and the parent portal.</p>
          <div className="final">
            <h2>Try the first week free.</h2>
            <div className="cta-row"><Link className="btn btn-go" to="/pricing">Start free trial</Link><Link className="btn btn-line" to="/login">Log in</Link></div>
          </div>
        </div>
        <footer className="wrap">
          <span>© {new Date().getFullYear()} Preppit</span>
          <div><Link to="/terms">Terms</Link><Link to="/privacy">Privacy</Link></div>
        </footer>
      </section>
    </div>
  );
};

export default LandingPage;
