/* Westbrook home: preloader timing, the headline's line-by-line entrance, and the pointer-aware hero. */
(function(){
  'use strict';
  var html = document.documentElement;
  var stage = document.querySelector('.hero.stage');
  if(!stage || !html.classList.contains('wb-motion')) return;
  var h1 = stage.querySelector('h1');
  var photo = stage.querySelector('.stage-photo');

  // 1. split the headline into its visual lines, so each line can rise out of its own mask
  function splitLines(){
    if(!h1 || h1.dataset.split) return;
    var text = h1.textContent.trim();
    h1.setAttribute('aria-label', text);
    var words = text.split(/\s+/);
    h1.innerHTML = words.map(function(w){ return '<span class="w" aria-hidden="true">'+w+'</span>'; }).join(' ');
    var spans = [].slice.call(h1.querySelectorAll('.w')), lines = [], top = null;
    spans.forEach(function(s){
      var t = s.offsetTop;
      if(top === null || Math.abs(t - top) > 4){ lines.push([]); top = t; }
      lines[lines.length-1].push(s.textContent);
    });
    h1.innerHTML = lines.map(function(l, i){
      return '<span class="ln" aria-hidden="true"><span style="--i:'+i+'">'+l.join(' ')+'</span></span>';
    }).join('');
    h1.dataset.split = '1';
  }
  // wait for the web fonts so the lines break where they will finally sit (never more than 700 ms)
  var fontsReady = new Promise(function(res){
    if(document.fonts && document.fonts.ready){ document.fonts.ready.then(res); setTimeout(res, 700); } else res();
  });
  fontsReady.then(splitLines);

  // 2. start the entrance; with the preloader, wait for it to lift
  function go(){ fontsReady.then(function(){ splitLines(); requestAnimationFrame(function(){ requestAnimationFrame(function(){ html.classList.add('wb-go'); }); }); }); }

  if(html.classList.contains('wb-intro')){
    var intro = document.querySelector('.intro');
    var started = performance.now(), lifted = false;
    var MIN = 1050, MAX = 1200;   // the children need about a second to hop in and join hands
    function lift(){
      if(lifted) return; lifted = true;
      html.classList.add('wb-lift');
      setTimeout(go, 180);
      setTimeout(function(){ html.classList.add('wb-done'); }, 700);
    }
    function whenReady(){
      var wait = Math.max(0, MIN - (performance.now() - started));
      setTimeout(lift, wait);
    }
    if(photo && !photo.complete){ photo.addEventListener('load', whenReady, {once:true}); photo.addEventListener('error', whenReady, {once:true}); }
    else whenReady();
    setTimeout(lift, MAX);                       // never longer than this, loaded or not
    ['pointerdown','keydown','wheel','touchstart'].forEach(function(ev){
      window.addEventListener(ev, lift, {once:true, passive:true});
    });
    if(intro) intro.addEventListener('click', lift);
  } else {
    go();
  }

  // 3. pointer-aware hero: a soft light follows the mouse over the red, the photo and words drift apart a few pixels
  var fine = window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches;
  if(!fine) return;
  var light = stage.querySelector('.stage-light');
  var text = stage.querySelector('.stage-text');
  html.classList.add('wb-pointer');
  var tx = 0, ty = 0, cx = 0, cy = 0, lx = 30, ly = 45, clx = 30, cly = 45, raf = 0, inView = true;
  function frame(){
    cx += (tx - cx) * .08; cy += (ty - cy) * .08;
    clx += (lx - clx) * .12; cly += (ly - cly) * .12;
    if(photo) photo.style.translate = (-cx * 10).toFixed(2)+'px '+(-cy * 7).toFixed(2)+'px';
    if(text) text.style.translate = (cx * 4).toFixed(2)+'px '+(cy * 3).toFixed(2)+'px';
    if(light){ light.style.setProperty('--lx', clx.toFixed(1)+'%'); light.style.setProperty('--ly', cly.toFixed(1)+'%'); }
    var still = Math.abs(tx-cx) < .002 && Math.abs(ty-cy) < .002 && Math.abs(lx-clx) < .05 && Math.abs(ly-cly) < .05;
    raf = still ? 0 : requestAnimationFrame(frame);
  }
  function kick(){ if(!raf && inView) raf = requestAnimationFrame(frame); }
  stage.addEventListener('pointermove', function(e){
    var r = stage.getBoundingClientRect();
    var px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
    tx = px * 2 - 1; ty = py * 2 - 1;
    lx = px * 100; ly = py * 100;
    stage.classList.add('lit');
    kick();
  });
  stage.addEventListener('pointerleave', function(){ tx = 0; ty = 0; stage.classList.remove('lit'); kick(); });
  if('IntersectionObserver' in window){
    new IntersectionObserver(function(es){ inView = es[0].isIntersecting; if(inView) kick(); }).observe(stage);
  }
})();
