/* Reader comments and reader stories for sunilkumarfca.com.
   - Comments box: <div class="reader-comments" data-page="page-slug"></div>
   - Story form:   <div id="story-form"></div>
   - Contact form: <div id="contact-form"></div>
   Comments and stories go to a private Google Sheet through a Google Apps Script
   web app owned by the site owner. Nothing shows on the site until the owner
   approves it. Emails are never shown on the site or stored in this repository.
   If ENDPOINT is empty, the boxes show an email link instead. */
(function(){
  var ENDPOINT = 'https://script.google.com/macros/s/AKfycbwPpfiSqXBOEbbcThw4ZNJvrIYMvCYVkshXayL4sbKfFhgb3ltytCBQQp61Ry4RVXFd/exec'; // Google Apps Script web app URL (ends in /exec). Set after setup.
  var CONTACT = 'sunil@sunilkumarfca.com';

  function track(name, params){ if (typeof gtag === 'function') gtag('event', name, params || {}); }
  function el(tag, attrs, text){
    var e = document.createElement(tag);
    if (attrs) for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (text) e.textContent = text;
    return e;
  }
  function field(form, label, name, type, opts){
    opts = opts || {};
    var wrap = el('label', {'class':'rv-field'});
    wrap.appendChild(el('span', null, label));
    var input = type === 'textarea' ? el('textarea', {name:name, rows: opts.rows || 5}) : el('input', {name:name, type:type});
    if (opts.required) input.required = true;
    if (opts.max) input.maxLength = opts.max;
    if (opts.auto) input.setAttribute('autocomplete', opts.auto);
    wrap.appendChild(input);
    if (opts.hint) wrap.appendChild(el('small', null, opts.hint));
    form.appendChild(wrap);
    return input;
  }
  function honeypot(form){
    var hp = el('input', {name:'website', type:'text', tabindex:'-1', autocomplete:'off', 'aria-hidden':'true'});
    hp.className = 'rv-hp';
    form.appendChild(hp);
  }
  function send(data, done, fail){
    var body = new URLSearchParams();
    for (var k in data) body.append(k, data[k]);
    fetch(ENDPOINT, {method:'POST', mode:'no-cors', body: body}).then(done).catch(fail);
  }
  function fallback(box, subject, intro){
    var p = el('p', {'class':'rv-note'});
    p.appendChild(document.createTextNode(intro + ' '));
    var a = el('a', {href:'mailto:' + CONTACT + '?subject=' + encodeURIComponent(subject)}, CONTACT);
    p.appendChild(a);
    box.appendChild(p);
  }

  /* ---------- Comments ---------- */
  function renderComments(box){
    var page = box.getAttribute('data-page') || location.pathname.replace(/^\/|\.html$/g, '') || 'home';
    box.appendChild(el('h2', null, 'Comments'));
    var list = el('div', {'class':'rv-list'});
    box.appendChild(list);
    if (!ENDPOINT){
      fallback(box, 'Comment on ' + page, 'To comment on this story, write to');
      return;
    }
    fetch(ENDPOINT + '?a=list&page=' + encodeURIComponent(page))
      .then(function(r){ return r.json(); })
      .then(function(items){
        if (!items || !items.length){ list.appendChild(el('p', {'class':'rv-note'}, 'No comments yet. Be the first to add one.')); return; }
        items.forEach(function(c){
          var item = el('div', {'class':'rv-item'});
          item.appendChild(el('p', {'class':'rv-meta'}, c.name + (c.date ? ' · ' + c.date : '')));
          item.appendChild(el('p', {'class':'rv-text'}, c.text));
          if (c.reply){
            var r = el('div', {'class':'rv-reply'});
            r.appendChild(el('p', {'class':'rv-meta'}, 'Sunil Kumar replied'));
            r.appendChild(el('p', {'class':'rv-text'}, c.reply));
            item.appendChild(r);
          }
          list.appendChild(item);
        });
      })
      .catch(function(){ list.appendChild(el('p', {'class':'rv-note'}, 'Comments could not load just now.')); });

    var form = el('form', {'class':'rv-form', novalidate:''});
    form.appendChild(el('h3', null, 'Add a comment'));
    var name = field(form, 'Your name (shown with your comment)', 'name', 'text', {required:true, max:80, auto:'name'});
    var email = field(form, 'Your email (optional, never shown)', 'email', 'email', {max:120, auto:'email', hint:'Only if you would like a personal reply.'});
    var text = field(form, 'Your comment', 'text', 'textarea', {required:true, max:2000, rows:4});
    honeypot(form);
    form.appendChild(el('p', {'class':'rv-note'}, 'Comments appear after Sunil reads them. Please do not name an organisation or a person. See the privacy page for how your details are used.'));
    var btn = el('button', {type:'submit', 'class':'btn primary'}, 'Send comment');
    form.appendChild(btn);
    var msg = el('p', {'class':'rv-msg', role:'status'});
    form.appendChild(msg);
    form.addEventListener('submit', function(e){
      e.preventDefault();
      if (!name.value.trim() || text.value.trim().length < 3){ msg.textContent = 'Please add your name and a comment.'; return; }
      btn.disabled = true; msg.textContent = 'Sending...';
      send({type:'comment', page:page, title:document.title, name:name.value.trim(), email:email.value.trim(), text:text.value.trim(), website:form.website.value},
        function(){ form.reset(); msg.textContent = 'Thank you. Your comment will appear once Sunil has read it.'; btn.disabled = false; track('reader_comment', {page:page}); },
        function(){ msg.textContent = 'Sorry, it did not send. Please email ' + CONTACT + '.'; btn.disabled = false; });
    });
    box.appendChild(form);
  }

  /* ---------- Story form ---------- */
  function renderStoryForm(box){
    if (!ENDPOINT){
      fallback(box, 'My story', 'Please send your story, with your name and country, to');
      return;
    }
    var form = el('form', {'class':'rv-form', novalidate:''});
    var name = field(form, 'Your name, as you would like it published', 'name', 'text', {required:true, max:80, auto:'name'});
    var country = field(form, 'Country', 'country', 'text', {required:true, max:60, auto:'country-name'});
    var role = field(form, 'Your role (optional, for example "Board member" or "Finance manager")', 'role', 'text', {max:80});
    var email = field(form, 'Your email (never published)', 'email', 'email', {required:true, max:120, auto:'email', hint:'We send you the edited story to approve before anything is published.'});
    var story = field(form, 'Your story: what happened, what it cost, and what you do differently now', 'story', 'textarea', {required:true, max:6000, rows:10, hint:'About 150 to 500 words is enough. Please do not name any organisation or person.'});
    var cwrap = el('label', {'class':'rv-check'});
    var consent = el('input', {type:'checkbox', name:'consent'});
    cwrap.appendChild(consent);
    cwrap.appendChild(el('span', null, 'I agree that Sunil Kumar may lightly edit my story and publish it on sunilkumarfca.com, and share it on Substack, Medium and X, with my name and country and without naming any organisation. I will see the edited version first, and I can ask for it to be removed at any time.'));
    form.appendChild(cwrap);
    honeypot(form);
    var btn = el('button', {type:'submit', 'class':'btn primary'}, 'Send my story');
    form.appendChild(btn);
    var msg = el('p', {'class':'rv-msg', role:'status'});
    form.appendChild(msg);
    form.addEventListener('submit', function(e){
      e.preventDefault();
      if (!name.value.trim() || !country.value.trim() || !/\S+@\S+\.\S+/.test(email.value) || story.value.trim().length < 50){
        msg.textContent = 'Please fill in your name, country, email and story.'; return;
      }
      if (!consent.checked){ msg.textContent = 'Please tick the consent box so we can publish your story.'; return; }
      btn.disabled = true; msg.textContent = 'Sending...';
      send({type:'story', name:name.value.trim(), country:country.value.trim(), role:role.value.trim(), email:email.value.trim(), story:story.value.trim(), consent:'yes', website:form.website.value},
        function(){ form.reset(); msg.textContent = 'Thank you. Sunil will read your story and send you the edited version to approve before it is published.'; btn.disabled = false; track('reader_story', {}); },
        function(){ msg.textContent = 'Sorry, it did not send. Please email your story to ' + CONTACT + '.'; btn.disabled = false; });
    });
    box.appendChild(form);
  }

  /* ---------- Contact form ---------- */
  function renderContactForm(box){
    if (!ENDPOINT) return; // the email address on the page is enough
    var form = el('form', {'class':'rv-form', novalidate:''});
    var twrap = el('label', {'class':'rv-field'});
    twrap.appendChild(el('span', null, 'What is it about?'));
    var topic = el('select', {name:'topic'});
    ['Question before buying', 'Help using a book or toolkit', 'Licence key or access', 'Refund', 'Something else'].forEach(function(t){
      topic.appendChild(el('option', {value:t}, t));
    });
    twrap.appendChild(topic);
    form.appendChild(twrap);
    var name = field(form, 'Your name', 'name', 'text', {required:true, max:80, auto:'name'});
    var email = field(form, 'Your email (we reply here)', 'email', 'email', {required:true, max:120, auto:'email'});
    var ref = field(form, 'Payment ID or checkout email (only for a purchase)', 'ref', 'text', {max:120, hint:'Rupee payments: the Razorpay ID starting with pay_. Gumroad: the email you used at checkout.'});
    var message = field(form, 'Your message', 'message', 'textarea', {required:true, max:4000, rows:6});
    honeypot(form);
    form.appendChild(el('p', {'class':'rv-note'}, 'Your details are used only to reply to you and are never shown on the site. See the privacy page.'));
    var btn = el('button', {type:'submit', 'class':'btn primary'}, 'Send message');
    form.appendChild(btn);
    var msg = el('p', {'class':'rv-msg', role:'status'});
    form.appendChild(msg);
    form.addEventListener('submit', function(e){
      e.preventDefault();
      if (!name.value.trim() || !/\S+@\S+\.\S+/.test(email.value) || message.value.trim().length < 10){
        msg.textContent = 'Please fill in your name, email and message.'; return;
      }
      btn.disabled = true; msg.textContent = 'Sending...';
      send({type:'contact', topic:topic.value, name:name.value.trim(), email:email.value.trim(), ref:ref.value.trim(), message:message.value.trim(), website:form.website.value},
        function(){ form.reset(); msg.textContent = 'Thank you. Your message has reached Sunil. You will get a reply by email within 2 business days.'; btn.disabled = false; track('contact_form', {topic:topic.value}); },
        function(){ msg.textContent = 'Sorry, it did not send. Please email ' + CONTACT + '.'; btn.disabled = false; });
    });
    box.appendChild(form);
  }

  var css = '.reader-comments{margin:48px 0 24px;padding-top:28px;border-top:1px solid var(--line,#D9D3C7);max-width:720px}' +
    '.reader-comments h2{font-size:1.5rem;margin-bottom:14px}.rv-form h3{font-family:Newsreader,Georgia,serif;font-weight:500;font-size:1.2rem;margin:24px 0 10px}' +
    '.rv-item{padding:14px 0;border-bottom:1px solid var(--line,#D9D3C7)}.rv-meta{margin:0;color:var(--slate,#5B6472);font-size:.88rem}.rv-text{margin:4px 0 0;white-space:pre-line}' +
    '.rv-reply{margin:10px 0 0 18px;padding-left:12px;border-left:2px solid var(--brass,#8A6A32)}' +
    '.rv-form{max-width:720px}.rv-field{display:block;margin:0 0 14px}.rv-field span{display:block;font-size:.95rem;margin-bottom:4px}' +
    '.rv-field input,.rv-field textarea,.rv-field select{width:100%;padding:10px;font:inherit;border:1px solid var(--line,#D9D3C7);border-radius:2px;background:#fff}' +
    '.rv-field small{display:block;color:var(--slate,#5B6472);margin-top:4px}.rv-check{display:flex;gap:10px;align-items:flex-start;margin:6px 0 18px;font-size:.95rem}' +
    '.rv-check input{margin-top:5px}.rv-note{color:var(--slate,#5B6472);font-size:.92rem}.rv-msg{min-height:1.4em;margin-top:12px}' +
    '.rv-hp{position:absolute;left:-9999px;width:1px;height:1px;opacity:0}.rv-form button[disabled]{opacity:.6}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  document.querySelectorAll('.reader-comments').forEach(renderComments);
  var sf = document.getElementById('story-form');
  if (sf) renderStoryForm(sf);
  var cf = document.getElementById('contact-form');
  if (cf) renderContactForm(cf);
})();
