/* Westbrook Early Learning Centre: shared behaviour for every page. */
(function(){
  'use strict';
  var CONFIG = {
    // Paste the Google Apps Script web app URL (ends in /exec) between the quotes to switch the waitlist on:
    endpoint: "",
    // Shown in error messages once it exists:
    email: "hello@westbrookelc.ca",
    // First month offered in the start-month list [year, month]:
    firstStart: [2027, 11]
  };
  var $ = function(id){ return document.getElementById(id); };
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  // header: border on scroll, footer year
  var head = document.querySelector('.head');
  var stage = document.querySelector('.hero.stage');
  var onScroll = function(){
    if(!head) return;
    head.classList.toggle('scrolled', window.scrollY > 8);
    // on the home page the menu sits over the photo, in white, until the page starts to scroll
    if(stage) head.classList.toggle('on-hero', window.scrollY < 24);
  };
  window.addEventListener('scroll', onScroll, {passive:true}); onScroll();
  var y = $('year'); if(y) y.textContent = String(Math.max(2026, new Date().getFullYear()));

  // navigation: dropdowns and the mobile menu
  var nav = $('nav'), burger = document.querySelector('.burger');
  var items = [].slice.call(document.querySelectorAll('.nav-item'));
  function closeAll(except){
    items.forEach(function(it){
      if(it === except) return;
      it.classList.remove('open');
      var b = it.querySelector('button.nav-link'); if(b) b.setAttribute('aria-expanded','false');
    });
  }
  items.forEach(function(it){
    var b = it.querySelector('button.nav-link'); if(!b) return;
    b.addEventListener('click', function(e){
      e.stopPropagation();
      var open = !it.classList.contains('open');
      closeAll(it); it.classList.toggle('open', open); b.setAttribute('aria-expanded', String(open));
    });
  });
  document.addEventListener('click', function(e){ if(!e.target.closest('.nav-item')) closeAll(); });
  document.addEventListener('keydown', function(e){
    if(e.key !== 'Escape') return;
    closeAll();
    if(nav && nav.classList.contains('open')){ nav.classList.remove('open'); burger.setAttribute('aria-expanded','false'); document.body.style.overflow=''; burger.focus(); }
  });
  if(burger && nav){
    burger.addEventListener('click', function(){
      var open = !nav.classList.contains('open');
      nav.classList.toggle('open', open); burger.setAttribute('aria-expanded', String(open));
      document.body.style.overflow = open ? 'hidden' : '';
    });
  }

  // the four notes: tap a child or a chip to hear it (sound only ever starts after a tap)
  var ctx = null;
  function play(freq){
    try{
      ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
      if(ctx.state === 'suspended') ctx.resume();
      var t = ctx.currentTime, g = ctx.createGain(), o = ctx.createOscillator(), o2 = ctx.createOscillator(), g2 = ctx.createGain();
      o.type = 'sine'; o.frequency.value = freq; o2.type = 'sine'; o2.frequency.value = freq*4; g2.gain.value = 0.08;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.28, t+0.012); g.gain.exponentialRampToValueAtTime(0.0001, t+1.3);
      o.connect(g); o2.connect(g2); g2.connect(g); g.connect(ctx.destination);
      o.start(t); o2.start(t); o.stop(t+1.35); o2.stop(t+1.35);
    }catch(e){}
  }
  var noteBtns = document.querySelectorAll('.note'), kids = document.querySelectorAll('.scene .kid');
  [].forEach.call(noteBtns, function(b, i){
    b.addEventListener('click', function(){
      play(parseFloat(b.dataset.freq));
      var k = kids[i]; b.classList.add('playing'); if(k) k.classList.add('playing');
      setTimeout(function(){ b.classList.remove('playing'); if(k) k.classList.remove('playing'); }, 700);
    });
  });
  [].forEach.call(kids, function(k, i){ k.addEventListener('click', function(){ if(noteBtns[i]) noteBtns[i].click(); }); });

  // questions page: open the answer named in the address, if any
  if(location.hash){
    var target = document.querySelector(location.hash);
    if(target && target.tagName === 'DETAILS') target.open = true;
  }

  // ---------------- waitlist form ----------------
  var form = $('waitlist-form');
  if(!form) return;
  var PREVIEW = !CONFIG.endpoint;
  var MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  var startSel = $('start');
  (function(){
    var o = document.createElement('option'); o.value=''; o.textContent='Choose a month'; startSel.appendChild(o);
    var yy = CONFIG.firstStart[0], m = CONFIG.firstStart[1];
    for(var i=0;i<30;i++){
      var opt = document.createElement('option');
      opt.value = yy+'-'+String(m).padStart(2,'0'); opt.textContent = MONTHS[m-1]+' '+yy; startSel.appendChild(opt);
      m++; if(m>12){ m=1; yy++; }
    }
    var ns = document.createElement('option'); ns.value='not-sure'; ns.textContent='Not sure yet'; startSel.appendChild(ns);
  })();

  // arriving from a program page preselects that program
  var programTouched = false;
  var want = new URLSearchParams(location.search).get('program');
  if(want){ [].forEach.call($('program').options, function(o){ if(o.value === want){ $('program').value = want; programTouched = true; } }); }

  function syncExpecting(){
    var exp = $('expecting').checked;
    $('child_dob-label').textContent = exp ? 'Due date' : 'Date of birth';
    $('child_name-label').innerHTML = exp ? 'Baby’s name <span class="opt">(optional)</span>' : 'Child’s first name';
    $('child_name').required = !exp;
    suggest();
  }
  $('expecting').addEventListener('change', syncExpecting);
  $('program').addEventListener('change', function(){ programTouched = true; clearErr('program'); suggest(); });

  function parseDate(v){ var p = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v||''); return p ? {y:+p[1], m:+p[2], d:+p[3]} : null; }
  function monthsBetween(b, sy, sm){ return (sy-b.y)*12 + (sm-b.m) - (1<b.d ? 1 : 0); }
  function ageText(mo){ var yy=Math.floor(mo/12), m=mo%12, parts=[]; if(yy) parts.push(yy+(yy===1?' year':' years')); if(m||!yy) parts.push(m+(m===1?' month':' months')); return parts.join(' '); }
  function suggest(){
    var box = $('suggest'), b = parseDate($('child_dob').value), s = startSel.value;
    box.hidden = true; box.classList.remove('warn');
    if(!b || !s || s === 'not-sure') return;
    var sy = +s.slice(0,4), sm = +s.slice(5,7), mo = monthsBetween(b, sy, sm);
    var who = $('child_name').value.trim();
    var name = who || ($('expecting').checked ? 'your baby' : 'your child');
    var startLabel = MONTHS[sm-1]+' '+sy;
    if(mo < 0){ box.classList.add('warn'); box.textContent = 'That start month is before the '+($('expecting').checked?'due date':'date of birth')+'. Choose a later month.'; box.hidden = false; return; }
    var inSchool = (sy > b.y+5) || (sy === b.y+5 && sm >= 9);
    var prog, extra = '';
    if(inSchool){ prog = 'After school'; }
    else if(mo < 30){ prog = 'Infant & toddler'; }
    else if(mo < 36){ prog = '3 to 5 years'; extra = ' Children between 30 and 36 months can join either program, so pick whichever suits you.'; }
    else { prog = '3 to 5 years'; }
    if(!programTouched) $('program').value = prog;
    box.textContent = 'Starting '+startLabel+', '+name+' will be '+ageText(mo)+' old. Suggested program: '+prog+'.'+extra;
    if(programTouched && $('program').value && $('program').value !== prog && !extra){ box.classList.add('warn'); box.textContent += ' You picked '+$('program').value+', which is fine if that’s what you want.'; }
    box.hidden = false;
  }
  ['child_dob','child_name'].forEach(function(id){ $(id).addEventListener('input', suggest); });
  startSel.addEventListener('change', function(){ clearErr('start'); suggest(); });

  function setErr(id, msg){ var f=$(id), e=$(id+'-err'); if(e) e.textContent=msg; var w=f&&f.closest('.field'); if(w) w.classList.add('invalid'); if(f) f.setAttribute('aria-invalid','true'); if(f&&e) f.setAttribute('aria-describedby', id+'-err'); }
  function clearErr(id){ var f=$(id), e=$(id+'-err'); if(e) e.textContent=''; var w=f&&f.closest('.field'); if(w) w.classList.remove('invalid'); if(f) f.removeAttribute('aria-invalid'); }
  ['parent_first','parent_last','email','phone','postal','child_name','child_dob'].forEach(function(id){ $(id).addEventListener('input', function(){ clearErr(id); }); });
  $('consent').addEventListener('change', function(){ $('consent-err').textContent=''; var s=$('form-status'); s.textContent=''; s.classList.remove('error'); });

  // only: 0 checks "About you", 1 checks "Your child", 2 checks consent. Left out, it checks everything.
  function validate(only){
    var first = null, ok = true, all = (only === undefined);
    function need(id, msg){ if(!$(id).value.trim()){ setErr(id, msg); ok = false; first = first || id; } }
    if(all || only === 0){
    need('parent_first', 'Enter your first name.');
    need('parent_last', 'Enter your last name.');
    var em = $('email').value.trim();
    if(!em){ setErr('email', 'Enter your email so we can reach you.'); ok=false; first=first||'email'; }
    else if(!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em)){ setErr('email', 'Check the email address. It should look like name@example.com.'); ok=false; first=first||'email'; }
    var ph = $('phone').value.trim();
    if(ph && ph.replace(/\D/g,'').length < 10){ setErr('phone', 'Enter a 10-digit phone number, or leave it blank.'); ok=false; first=first||'phone'; }
    var pc = $('postal').value.trim();
    if(pc && !/^[A-Za-z]\d[A-Za-z] ?\d[A-Za-z]\d$/.test(pc)){ setErr('postal', 'Use a Canadian postal code like V3B 0A5, or leave it blank.'); ok=false; first=first||'postal'; }
    }
    if(all || only === 1){
    if(!$('expecting').checked) need('child_name', 'Enter your child’s first name.');
    var b = parseDate($('child_dob').value);
    if(!b){ setErr('child_dob', $('expecting').checked ? 'Enter your due date.' : 'Enter your child’s date of birth.'); ok=false; first=first||'child_dob'; }
    else {
      var today = new Date(), d = new Date(b.y, b.m-1, b.d);
      if(!$('expecting').checked && d > today){ setErr('child_dob', 'That date is in the future. If you’re expecting, tick the box above.'); ok=false; first=first||'child_dob'; }
      if(b.y < today.getFullYear()-13){ setErr('child_dob', 'Check the year on that date.'); ok=false; first=first||'child_dob'; }
    }
    need('start', 'Choose a start month, or pick “Not sure yet”.');
    need('program', 'Choose a program.');
    }
    if((all || only === 2) && !$('consent').checked){ $('consent-err').textContent = 'Tick this box so we can keep your request on the waitlist.'; ok=false; first=first||'consent'; }
    if(first){
      var fs = $(first).closest('fieldset'), at = [].indexOf.call(sets, fs);
      if(stepped && at > -1 && at !== step) show(at, false);
      $(first).focus({preventScroll:false});
    }
    return ok;
  }

  // ---- three short steps instead of one long form ----
  var sets = form.querySelectorAll('fieldset'), step = 0, stepped = false, last = sets.length - 1;
  var stepNames = ['About you', 'Your child', 'Confirm'];
  var bar = document.createElement('ol'); bar.className = 'stepbar';
  stepNames.forEach(function(n, i){ var li = document.createElement('li'); li.innerHTML = '<span>'+(i+1)+'</span>'+n; bar.appendChild(li); });
  var review = document.createElement('div'); review.className = 'review'; sets[last].insertBefore(review, sets[last].children[1] || null);
  var navRow = document.createElement('div'); navRow.className = 'step-nav';
  var back = document.createElement('button'); back.type = 'button'; back.className = 'btn quiet'; back.textContent = 'Back';
  var next = document.createElement('button'); next.type = 'button'; next.className = 'btn'; next.textContent = 'Next';
  navRow.appendChild(back); navRow.appendChild(next);
  var submitRow = form.querySelector('.submit-row');
  form.insertBefore(bar, form.firstChild); form.insertBefore(navRow, submitRow);
  submitRow.insertBefore(back.cloneNode(true), submitRow.firstChild);
  var back2 = submitRow.firstChild; back2.addEventListener('click', function(){ show(step-1, true); });
  function esc(s){ return String(s).replace(/[&<>"]/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }
  function fillReview(){
    var exp = $('expecting').checked, child = $('child_name').value.trim() || (exp ? 'Baby (expecting)' : 'Your child');
    var st = startSel.options[startSel.selectedIndex] ? startSel.options[startSel.selectedIndex].text : '';
    var sch = form.querySelector('input[name="schedule"]:checked');
    review.innerHTML = '<dl><div><dt>You</dt><dd>'+esc($('parent_first').value.trim()+' '+$('parent_last').value.trim())+'<small>'+esc($('email').value.trim())+'</small></dd></div>'+
      '<div><dt>'+(exp?'Baby':'Child')+'</dt><dd>'+esc(child)+'<small>'+(exp?'Due ':'Born ')+esc($('child_dob').value)+'</small></dd></div>'+
      '<div><dt>Program</dt><dd>'+esc($('program').value)+'<small>'+esc(st)+(sch?', '+esc(sch.parentNode.textContent.trim().toLowerCase()):'')+'</small></dd></div></dl>';
  }
  function show(n, focus){
    step = Math.max(0, Math.min(last, n));
    [].forEach.call(sets, function(fs, i){ fs.hidden = (i !== step); });
    [].forEach.call(bar.children, function(li, i){ li.className = i < step ? 'done' : (i === step ? 'now' : ''); if(i === step) li.setAttribute('aria-current','step'); else li.removeAttribute('aria-current'); });
    back.hidden = (step === 0); navRow.hidden = (step === last); submitRow.hidden = (step !== last);
    if(step === last) fillReview();
    if(focus){ var f = sets[step].querySelector('input:not([type=hidden]),select,textarea'); if(f) f.focus({preventScroll:true}); $('waitlist-card').scrollIntoView({behavior: reduce ? 'auto' : 'smooth', block:'start'}); }
  }
  next.addEventListener('click', function(){ if(validate(step)) show(step+1, true); });
  back.addEventListener('click', function(){ show(step-1, true); });
  form.classList.add('stepped'); stepped = true; show(0, false);

  var loadedAt = Date.now();
  form.addEventListener('submit', function(ev){
    ev.preventDefault();
    var status = $('form-status'); status.textContent=''; status.classList.remove('error');
    if(stepped && step < last){ if(validate(step)) show(step+1, true); return; }
    if(!validate()){ status.textContent = 'Check the highlighted fields.'; status.classList.add('error'); return; }
    var fd = new FormData(form);
    var payload = {
      parent_first: fd.get('parent_first').trim(), parent_last: fd.get('parent_last').trim(),
      email: fd.get('email').trim(), phone: (fd.get('phone')||'').trim(),
      postal: (fd.get('postal')||'').trim().toUpperCase().replace(/^([A-Z]\d[A-Z]) ?(\d[A-Z]\d)$/, '$1 $2'),
      heard: fd.get('heard')||'', expecting: $('expecting').checked, child_name: (fd.get('child_name')||'').trim(),
      child_dob: fd.get('child_dob'), start: fd.get('start'), program: fd.get('program'), schedule: fd.get('schedule')||'',
      notes: (fd.get('notes')||'').trim(), consent: $('consent').checked, updates: $('updates').checked,
      company: fd.get('company')||'', elapsed_ms: Date.now()-loadedAt, page: location.href.split('#')[0].split('?')[0]
    };
    var btn = $('submit-btn'); btn.disabled = true; btn.textContent = 'Saving…';
    var finish = function(ref, preview){ showDone(payload, ref, preview); btn.disabled=false; btn.textContent='Join the waitlist'; };
    if(PREVIEW){ setTimeout(function(){ finish(null, true); }, 500); return; }
    var ctl = ('AbortController' in window) ? new AbortController() : null;
    var timer = setTimeout(function(){ if(ctl) ctl.abort(); }, 20000);
    fetch(CONFIG.endpoint, {method:'POST', body:JSON.stringify(payload), headers:{'Content-Type':'text/plain;charset=utf-8'}, signal: ctl ? ctl.signal : undefined})
      .then(function(r){ return r.json(); })
      .then(function(res){ clearTimeout(timer); if(res && res.ok){ finish(res.ref||null, false); } else { fail((res&&res.message)||null); } })
      .catch(function(){ clearTimeout(timer); fail(null); });
    function fail(msg){
      btn.disabled=false; btn.textContent='Join the waitlist';
      status.classList.add('error');
      status.textContent = msg || ('We couldn’t save your request. Check your connection and try again.' + (CONFIG.email ? ' If it keeps happening, email '+CONFIG.email+'.' : ''));
    }
  });

  function showDone(p, ref, preview){
    form.hidden = true; var d = $('done'); d.hidden = false;
    $('done-title').textContent = 'You’re on the list, '+p.parent_first+'.';
    var child = p.child_name || (p.expecting ? 'your baby' : 'your child');
    var when = p.start === 'not-sure' ? 'when you’re ready' : 'from '+startSel.options[startSel.selectedIndex].text;
    var dateStr = new Date().toLocaleDateString('en-CA', {year:'numeric', month:'long', day:'numeric'});
    $('done-body').textContent = 'We’ve saved your request for '+child+' in our '+p.program.toLowerCase()+' program, '+when+'. It was received on '+dateStr+'. We’ll be in touch at '+p.email+' when registration opens.';
    $('done-ref').hidden = !ref; if(ref) $('ref').textContent = ref;
    $('preview-note').hidden = !preview;
    d.focus(); d.scrollIntoView({behavior: reduce ? 'auto' : 'smooth', block:'center'});
  }
  $('again').addEventListener('click', function(){
    ['child_name','child_dob','notes'].forEach(function(id){ $(id).value=''; });
    $('expecting').checked = false; programTouched = false; $('program').value=''; startSel.value='';
    syncExpecting(); $('done').hidden = true; form.hidden = false; $('consent').checked = false; if(stepped) show(1, false); $('child_name').focus();
  });
  syncExpecting();

})();

(function(){
  // Our centre: make the room explorer's frame exactly as tall as its content
  document.querySelectorAll("iframe.explorer").forEach(function(frame){
    function wire(){
      try{
        var panel = frame.contentDocument && frame.contentDocument.querySelector("main");
        if(!panel) return;
        var fit = function(){ frame.style.height = Math.ceil(panel.getBoundingClientRect().height) + "px"; };
        fit();
        if("ResizeObserver" in window) new ResizeObserver(fit).observe(panel);
      }catch(e){ /* a frame we cannot read keeps its CSS height */ }
    }
    frame.addEventListener("load", wire);
    wire();
  });
})();

// Smooth scrolling. Off for people who ask their device for less motion; touch screens keep their own scrolling.
(function(){
  if(!window.Lenis) return;
  if(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  try{
    window.westbrookScroll = new Lenis({ autoRaf:true, lerp:0.1, anchors:{ offset:-100 } });
  }catch(e){ /* the page scrolls normally without it */ }
})();

// Things rise into place as they come into view, one after another within a row.
(function(){
  if(!("IntersectionObserver" in window)) return;
  if(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  var single = ".section-head,.split>*,.callout,.cta,.plan,.explorer,.pager,.rows,.ticks,.bleed-photo,.bleed-text>div,.photo-row,.bignums,.wl-wrap>*,.qa>*,.table-panel,.post-list";
  var rows = ".doors,.parts,.panel-grid,.road,.facts,.steps,.posts";
  var seen = [];
  function tag(el, delay){
    if(el.closest(".hero,.phero,.head,.foot,.marquee") || el.classList.contains("rv")) return;
    if(el.querySelector(".rv") || (el.parentElement && el.parentElement.closest(".rv"))) return;
    el.classList.add("rv"); if(delay) el.style.setProperty("--d", delay + "ms"); seen.push(el);
  }
  document.querySelectorAll(rows).forEach(function(row){
    if(row.closest(".hero,.phero")) return;
    Array.prototype.forEach.call(row.children, function(child, i){ tag(child, Math.min(i, 5) * 90); });
  });
  document.querySelectorAll(single).forEach(function(el){ tag(el, 0); });
  var io = new IntersectionObserver(function(entries){
    entries.forEach(function(en){ if(en.isIntersecting){ en.target.classList.add("in"); io.unobserve(en.target); } });
  }, { rootMargin:"0px 0px -7% 0px", threshold:0.01 });
  seen.forEach(function(el){ io.observe(el); });
  // never leave anything hidden: if the page is printed or a browser skips the observer, show everything
  window.addEventListener("beforeprint", function(){ seen.forEach(function(el){ el.classList.add("in"); }); });
})();

