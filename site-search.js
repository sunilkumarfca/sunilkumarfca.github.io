/* Site search for sunilkumarfca.com: searches search-index.json in the browser.
   No third-party service. Search terms are counted in Google Analytics (GA4 event "search"). */
(function(){
  var input = document.getElementById('search-page-q');
  var form = document.getElementById('search-page-form');
  var list = document.getElementById('search-results');
  var status = document.getElementById('search-status');
  var help = document.getElementById('search-help');
  if (!input || !list) return;

  var index = null, lastLogged = '', logTimer = null, currentQuery = '';
  var STOP = {a:1,an:1,and:1,the:1,of:1,to:1,'in':1,for:1,on:1,is:1,are:1,what:1,how:1,my:1,our:1,with:1,by:1,'do':1,does:1,i:1,we:1,it:1,or:1,at:1,be:1,can:1};
  var SYN = {ngo:['nonprofit','charity','ngos'], nonprofit:['ngo','charity'], charity:['ngo','nonprofit'],
    board:['trustee','trustees'], trustee:['board'], cfo:['finance'], csr:['funder','donor'],
    donor:['funder','donors'], funder:['donor','funders'], book:['books'], toolkit:['toolkits','assessment'],
    check:['assessment'], free:['free'], audiobook:['audiobooks','spotify'], video:['videos','youtube','watch']};

  function track(name, params){ if (typeof gtag === 'function') gtag('event', name, params || {}); }
  function norm(s){ return (s || '').toLowerCase().replace(/([a-z0-9])[-‑–]([a-z0-9])/g, '$1$2').replace(/[^a-z0-9ऀ-ॿ]+/g, ' ').trim(); }
  function esc(s){ return s.replace(/[&<>"]/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }
  function cleanTitle(t){ return t.replace(/\s*[—|–-]\s*CA Sunil Kumar,? FCA\s*$/i, '').replace(/\s*\|\s*CA Sunil Kumar.*$/i, ''); }

  function terms(q){
    return norm(q).split(' ').filter(function(w){ return w && !STOP[w]; });
  }
  function countHits(hay, word){
    var re = new RegExp('(^| )' + word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + (word.length >= 3 ? '[a-z0-9]*' : '(?= |$)'), 'g');
    var m = hay.match(re); return m ? m.length : 0;
  }
  function scoreDoc(d, words){
    var total = 0, matched = 0;
    for (var i = 0; i < words.length; i++) {
      var alts = [words[i]].concat(SYN[words[i]] || []), best = 0;
      for (var j = 0; j < alts.length; j++) {
        var w = alts[j], weight = j === 0 ? 1 : 0.5;
        var s = Math.min(countHits(d._t, w), 2) * 15 + Math.min(countHits(d._h, w), 3) * 4 + Math.min(countHits(d._d, w), 2) * 5 + Math.min(countHits(d._x, w), 6);
        if (s * weight > best) best = s * weight;
      }
      if (best > 0) matched++;
      total += best;
    }
    if (words.length > 1) {          // whole phrase bonus, e.g. "reserves policy"
      var phrase = words.join(' ');
      if (d._t.indexOf(phrase) > -1) total += 40;
      if (d._h.indexOf(phrase) > -1) total += 15;
      if (d._d.indexOf(phrase) > -1) total += 15;
      if (d._x.indexOf(phrase) > -1) total += 8;
    }
    return {score: total, matched: matched};
  }
  // A pattern that finds a search word in the original text, allowing hyphens inside it ("fc4" finds "FC-4").
  function wordRe(w, flags){
    var body = w.split('').map(function(c){ return c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }).join('[-\u2011\u2013]?');
    return new RegExp('(' + body + '[a-z0-9]*)', flags);
  }
  function snippet(d, words){
    function has(t){ return t && words.some(function(w){ return wordRe(w, 'i').test(t); }); }
    var text = has(d.d) ? d.d : has(d.x) ? d.x : has(d.h) ? d.h.replace(/ \| /g, ' \u00b7 ') : (d.d || d.x);
    var pos = -1;
    for (var i = 0; i < words.length && pos < 0; i++) { var m = wordRe(words[i], 'i').exec(text); if (m) pos = m.index; }
    var start = Math.max(0, pos - 80);
    var s = text.slice(start, start + 230);
    if (start > 0) s = '\u2026' + s.replace(/^\S*\s/, '');
    if (start + 230 < text.length) s = s.replace(/\s\S*$/, '') + '\u2026';
    var out = esc(s);
    var longWords = words.filter(function(w){ return w.length >= 2; });
    if (longWords.length) {
      var all = new RegExp(longWords.map(function(w){ return wordRe(w, '').source; }).join('|'), 'gi');
      out = out.replace(all, function(m){ return '<mark>' + m + '</mark>'; });
    }
    return out;
  }

  function run(q, opts){
    opts = opts || {};
    currentQuery = q.trim();
    var words = terms(q);
    list.innerHTML = '';
    if (!currentQuery) { status.textContent = ''; help.hidden = false; return; }
    if (!index) { status.textContent = 'Loading…'; return; }
    var scored = [];
    index.forEach(function(d){
      var r = scoreDoc(d, words);
      if (r.score > 0) scored.push({d: d, s: r.score + r.matched * 100, m: r.matched});
    });
    var all = scored.filter(function(r){ return r.m === words.length; });
    var results = all.length ? all : scored;   // all words first; otherwise any word
    results.sort(function(a, b){ return b.s - a.s; });
    results = results.slice(0, 25);
    if (!words.length) results = [];
    status.textContent = results.length
      ? (results.length + (results.length === 1 ? ' page' : ' pages') + ' found for “' + currentQuery + '”' + (all.length ? '' : ' (pages with some of your words)'))
      : 'Nothing found for “' + currentQuery + '”.';
    help.hidden = results.length > 0;
    results.forEach(function(r){
      var li = document.createElement('li');
      li.innerHTML = '<a class="r-title" href="' + esc(r.d.u) + '">' + esc(cleanTitle(r.d.t) || r.d.u) + '</a>' +
        '<div class="r-url">sunilkumarfca.com' + esc(r.d.u === '/' ? '' : r.d.u) + '</div><p>' + snippet(r.d, words) + '</p>';
      list.appendChild(li);
    });
    scheduleLog(currentQuery, results.length, opts.now);
  }

  // Log the search term once the visitor stops typing (not on every key press).
  function scheduleLog(q, n, now){
    clearTimeout(logTimer);
    logTimer = setTimeout(function(){
      var key = q.toLowerCase();
      if (!key || key === lastLogged) return;
      lastLogged = key;
      track('search', {search_term: key.slice(0, 100), results_count: n});
      if (n === 0) track('search_no_results', {search_term: key.slice(0, 100)});
    }, now ? 0 : 1500);
  }

  function setUrl(q){
    try { history.replaceState(null, '', q ? '?q=' + encodeURIComponent(q) : location.pathname); } catch (e) {}
  }

  var t = null;
  input.addEventListener('input', function(){
    clearTimeout(t);
    t = setTimeout(function(){ run(input.value); setUrl(input.value.trim()); }, 150);
  });
  form.addEventListener('submit', function(e){
    e.preventDefault(); run(input.value, {now: true}); setUrl(input.value.trim());
  });
  list.addEventListener('click', function(e){
    var a = e.target.closest('a'); if (!a) return;
    track('search_result_click', {search_term: currentQuery.toLowerCase().slice(0, 100), link_url: a.getAttribute('href')});
  });
  document.querySelectorAll('.search-chips a').forEach(function(a){
    a.addEventListener('click', function(e){
      e.preventDefault(); input.value = a.textContent; run(a.textContent, {now: true}); setUrl(a.textContent); input.focus();
    });
  });

  var start = new URLSearchParams(location.search).get('q') || '';
  input.value = start;
  var header = document.getElementById('site-search-q'); if (header) header.value = start;
  if (start) status.textContent = 'Loading…';

  fetch('/search-index.json').then(function(r){ return r.json(); }).then(function(data){
    index = data.map(function(d){
      d._t = ' ' + norm(d.t) + ' '; d._h = norm(d.h); d._d = norm(d.d); d._x = norm(d.x);
      d._t = d._t.trim(); return d;
    });
    run(input.value, {now: true});
  }).catch(function(){
    status.textContent = 'Search could not load. Please try again, or use the menu above.';
  });
  if (!start) input.focus();
})();
