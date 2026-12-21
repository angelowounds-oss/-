(function () {
  var doc = document, root = doc.documentElement;
  var $ = function (s, r) { return (r || doc).querySelector(s); };
  var LS = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };
  var L = {
    screen: '화면 ', mode: { auto: '자동', dark: '다크', light: '라이트' }, fav: '☆ 즐겨찾기', unfav: '★ 즐겨찾기 해제',
    up: '고마워요! 더 잘 만들게요.', down: '알려줘서 고마워요. 고칠 점을 찾아볼게요.', copied: '복사됨',
    kicker: '오늘의 계산', brand: '간편계산기', cta: '나도 계산해보기', cardLabel: '이미지 카드', cardAlt: ' 결과 이미지 카드',
    cardTip: '이미지를 길게 눌러(또는 우클릭) 저장하세요', download: '다운로드', close: '닫기', share: '결과 복사해서 공유',
    mkCard: '이미지 카드 만들기', ns: '', shareNote: '공유 링크에는 입력한 숫자가 함께 담겨요. 연봉처럼 민감한 값은 공유할 때 주의하세요.'
  };
  try { if (window.__L) for (var k in window.__L) L[k] = window.__L[k]; } catch (e) {}
  var isHome = !!$('.hero');
  var file = (location.pathname.split('/').pop() || 'index.html');

  /* accent color */
  try { var ac = localStorage.getItem('accent'); if (ac) root.style.setProperty('--lime', ac); } catch (e) {}
  doc.querySelectorAll('.theme button').forEach(function (b) {
    b.style.background = b.dataset.c;
    b.addEventListener('click', function () {
      root.style.setProperty('--lime', b.dataset.c);
      try { localStorage.setItem('accent', b.dataset.c); } catch (e) {}
    });
  });

  /* light / dark / auto */
  var MODES = ['auto', 'dark', 'light'], LABEL = L.mode;
  var mode = 'auto';
  try { mode = localStorage.getItem('mode') || 'auto'; } catch (e) {}
  function applyMode(m) { if (m === 'dark' || m === 'light') root.setAttribute('data-theme', m); else root.removeAttribute('data-theme'); }
  applyMode(mode);
  var mb = $('.modebtn');
  if (mb) {
    mb.textContent = L.screen + LABEL[mode];
    mb.addEventListener('click', function () {
      mode = MODES[(MODES.indexOf(mode) + 1) % 3];
      applyMode(mode);
      try { localStorage.setItem('mode', mode); } catch (e) {}
      mb.textContent = L.screen + LABEL[mode];
    });
  }

  var cs = $('#cur');
  if (cs) {
    try { var cv = localStorage.getItem('cur'); cs.value = cv === null ? '$' : cv; } catch (e) {}
    cs.addEventListener('change', function () { try { localStorage.setItem('cur', cs.value); } catch (e) {} location.reload(); });
  }

  var title = doc.title.split(' - ')[0];

  /* favorites + recent */
  function clean(list) {
    return (Array.isArray(list) ? list : []).filter(function (x) {
      return x && typeof x.s === 'string' && typeof x.t === 'string' && /^[a-z0-9-]+\.html$/.test(x.s) && x.t.length < 80;
    });
  }
  var favs = clean(LS.get('favs' + L.ns, [])), recent = clean(LS.get('recent' + L.ns, []));
  function inFav(s) { return favs.some(function (f) { return f.s === s; }); }
  var h1 = $('main h1');
  var isTool = !isHome && h1 && $('main .card') && !/^(about|terms|privacy|404|course-[a-z0-9-]+|saju-tarot)\.html$/.test(file);
  var favBtn = null;
  if (isTool) {
    recent = recent.filter(function (r) { return r.s !== file; });
    recent.unshift({ s: file, t: title });
    LS.set('recent' + L.ns, recent.slice(0, 8));
    var fb = doc.createElement('button');
    fb.type = 'button'; fb.className = 'favbtn';
    var paint = function () { var on = inFav(file); fb.textContent = on ? L.unfav : L.fav; fb.setAttribute('aria-pressed', on ? 'true' : 'false'); };
    paint();
    fb.addEventListener('click', function () {
      if (inFav(file)) favs = favs.filter(function (f) { return f.s !== file; });
      else favs.unshift({ s: file, t: title });
      LS.set('favs' + L.ns, favs); paint();
    });
    favBtn = fb;
    var firstCard = $('main .card');
    if (firstCard) firstCard.insertAdjacentElement('afterend', fb); else h1.insertAdjacentElement('afterend', fb);
  }
  if (isHome) {
    var list = $('#minelist'), box = $('#mine');
    if (list && box) {
      var seen = {}, items = [];
      favs.forEach(function (f) { if (!seen[f.s]) { seen[f.s] = 1; items.push({ s: f.s, t: '★ ' + f.t }); } });
      recent.forEach(function (r) { if (!seen[r.s] && items.length < 10) { seen[r.s] = 1; items.push(r); } });
      if (items.length) {
        items.forEach(function (it) { var a = doc.createElement('a'); a.className = 'pill'; a.href = it.s; a.textContent = it.t; list.appendChild(a); });
        box.hidden = false;
      }
    }
  }

  /* quick feedback */
  var fbBox = $('.fb');
  if (fbBox) {
    var fkey = 'fb' + L.ns + ':' + fbBox.dataset.slug, msg = $('.fbt', fbBox), done = LS.get(fkey, null);
    var thank = function (v) { msg.textContent = v === 'up' ? L.up : L.down; fbBox.classList.add('voted'); };
    if (done) thank(done);
    fbBox.querySelectorAll('button[data-v]').forEach(function (b) {
      b.addEventListener('click', function () {
        if (LS.get(fkey, null)) return;
        var v = b.dataset.v; LS.set(fkey, v); thank(v);
        try { if (window.goatcounter && window.goatcounter.count) window.goatcounter.count({ path: 'feedback/' + v + '/' + fbBox.dataset.slug, title: title, event: true }); } catch (e) {}
      });
    });
  }

  /* share text + image card */
  var out = doc.getElementById('out'), r = $('.result') || out;
  function bodyText() {
    return out ? out.innerText.trim()
      : Array.prototype.map.call(doc.querySelectorAll('.result'), function (e) { return e.innerText.trim(); }).filter(Boolean).join('\n');
  }
  function copy(t, btn, label) {
    var done = function () { btn.textContent = L.copied; setTimeout(function () { btn.textContent = label; }, 1800); };
    var fallback = function () { var a = doc.createElement('textarea'); a.value = t; doc.body.appendChild(a); a.select(); try { doc.execCommand('copy'); done(); } catch (e) {} a.remove(); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(done, fallback); else fallback();
  }

  function wrap(ctx, text, maxW) {
    var words = text.split(' '), lines = [], cur = '';
    words.forEach(function (w) {
      var t = cur ? cur + ' ' + w : w;
      if (ctx.measureText(t).width <= maxW) { cur = t; return; }
      if (cur) { lines.push(cur); cur = ''; }
      if (ctx.measureText(w).width <= maxW) { cur = w; return; }
      var piece = '';
      for (var i = 0; i < w.length; i++) {
        if (ctx.measureText(piece + w[i]).width > maxW && piece) { lines.push(piece); piece = w[i]; } else piece += w[i];
      }
      cur = piece;
    });
    if (cur) lines.push(cur);
    return lines;
  }
  function rr(ctx, x, y, w, h, rad) {
    ctx.beginPath(); ctx.moveTo(x + rad, y); ctx.arcTo(x + w, y, x + w, y + h, rad); ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad); ctx.arcTo(x, y, x + w, y, rad); ctx.closePath();
  }
  function drawCard(ttl, lines) {
    var W = 1080, cx = 70, cw = W - 160, px = cx + 56, tw = cw - 112, cy = 130;
    var lime = getComputedStyle(root).getPropertyValue('--lime').trim() || '#c8f542';
    var tmp = doc.createElement('canvas').getContext('2d');
    var ops = [], py = cy + 170;
    tmp.font = '64px "Jua", "Noto Sans KR", sans-serif';
    wrap(tmp, ttl, tw).slice(0, 2).forEach(function (l) { ops.push({ t: l, f: '64px "Jua", "Noto Sans KR", sans-serif', y: py, c: '#141414' }); py += 80; });
    py += 28;
    lines.slice(0, 9).forEach(function (ln, idx) {
      var big = idx === 0, f = (big ? '700 60px' : '400 42px') + ' "Noto Sans KR", sans-serif';
      tmp.font = f;
      wrap(tmp, ln, tw).slice(0, big ? 3 : 2).forEach(function (w) {
        ops.push({ t: w, f: f, y: py, c: big ? '#141414' : '#3a3656', hl: big ? tmp.measureText(w).width : 0 });
        py += big ? 80 : 58;
      });
      py += big ? 22 : 8;
    });
    var ch = Math.max(520, py - cy + 40), H = cy + ch + 70 + 96 + 90;
    var c = doc.createElement('canvas'); c.width = W; c.height = H;
    var x = c.getContext('2d');
    x.fillStyle = '#f6f4ff'; x.fillRect(0, 0, W, H);
    x.strokeStyle = '#ddd7ff'; x.lineWidth = 2;
    for (var yy = 36; yy < H; yy += 72) { x.beginPath(); x.moveTo(0, yy); x.lineTo(W, yy); x.stroke(); }
    x.fillStyle = '#141414'; rr(x, cx + 20, cy + 20, cw, ch, 44); x.fill();
    x.fillStyle = '#ffffff'; rr(x, cx, cy, cw, ch, 44); x.fill();
    x.lineWidth = 8; x.strokeStyle = '#141414'; rr(x, cx, cy, cw, ch, 44); x.stroke();
    x.textBaseline = 'alphabetic';
    x.fillStyle = '#5b3df5'; x.font = '700 40px "Gaegu", "Noto Sans KR", sans-serif'; x.fillText(L.kicker, px, cy + 84);
    ops.forEach(function (o) {
      if (o.hl) { x.fillStyle = lime; x.fillRect(px - 10, o.y - 56, o.hl + 20, 74); }
      x.fillStyle = o.c; x.font = o.f; x.fillText(o.t, px, o.y);
    });
    var fy = cy + ch + 70;
    x.fillStyle = lime; rr(x, 70, fy, 360, 96, 24); x.fill();
    x.lineWidth = 6; x.strokeStyle = '#141414'; rr(x, 70, fy, 360, 96, 24); x.stroke();
    x.fillStyle = '#141414'; x.font = '48px "Jua", "Noto Sans KR", sans-serif'; x.fillText(L.brand, 106, fy + 66);
    x.fillStyle = '#5a5675'; x.font = '400 34px "Noto Sans KR", sans-serif'; x.textAlign = 'right';
    x.fillText(L.cta, W - 80, fy + 62); x.textAlign = 'left';
    return c.toDataURL('image/png');
  }
  function showCard(url) {
    var ov = doc.createElement('div'); ov.className = 'overlay'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', L.cardLabel);
    var box = doc.createElement('div'); box.className = 'ovbox';
    var img = doc.createElement('img'); img.src = url; img.alt = title + L.cardAlt;
    var tip = doc.createElement('p'); tip.textContent = L.cardTip;
    var row = doc.createElement('div'); row.className = 'actions';
    var dl = doc.createElement('a'); dl.className = 'btnlink'; dl.href = url; dl.download = L.brand + '-' + file.replace('.html', '') + '.png'; dl.textContent = L.download;
    var cl = doc.createElement('button'); cl.type = 'button'; cl.textContent = L.close;
    row.appendChild(dl); row.appendChild(cl); box.appendChild(img); box.appendChild(tip); box.appendChild(row); ov.appendChild(box); doc.body.appendChild(ov);
    var close = function () { ov.remove(); };
    cl.addEventListener('click', close); ov.addEventListener('click', function (e) { if (e.target === ov) close(); });
  }

  if (r && !isHome) {
    var host = out || r.closest('.card') || r;
    var row = doc.createElement('div'); row.className = 'actions';
    if (!r.querySelector('button')) {
      var sb = doc.createElement('button'); sb.type = 'button'; sb.className = 'sharebtn'; sb.textContent = L.share;
      sb.addEventListener('click', function () {
        var shareText = title + '\n' + bodyText();
        if (navigator.share) {
          navigator.share({ title: title, text: shareText, url: location.href }).catch(function () {});
        } else {
          copy(shareText + '\n' + location.href, sb, L.share);
        }
      });
      row.appendChild(sb);
    }
    var ib = doc.createElement('button'); ib.type = 'button'; ib.className = 'imgbtn'; ib.textContent = L.mkCard;
    ib.addEventListener('click', function () {
      var lines = bodyText().split('\n').map(function (s) { return s.trim(); }).filter(function (s) { return s && s.indexOf(L.share) !== 0 && s.indexOf(L.mkCard) !== 0; });
      var go = function () { showCard(drawCard(title, lines)); };
      if (doc.fonts && doc.fonts.load) Promise.all([doc.fonts.load('64px Jua'), doc.fonts.load('700 40px "Noto Sans KR"')]).then(go, go); else go();
    });
    row.appendChild(ib);
    host.insertAdjacentElement('afterend', row);
    if (favBtn) row.insertAdjacentElement('afterend', favBtn);
    var syncRow = function () { row.hidden = !bodyText().length; };
    syncRow();
    try {
      var mo = new MutationObserver(syncRow);
      (out ? [out] : Array.prototype.slice.call(doc.querySelectorAll('.result'))).forEach(function (el) { mo.observe(el, { childList: true, subtree: true, characterData: true }); });
    } catch (e) {}
    if (typeof IDS !== 'undefined') {
      var note = doc.createElement('p'); note.className = 'sharenote';
      note.textContent = L.shareNote;
      row.insertAdjacentElement('afterend', note);
      if (favBtn) note.insertAdjacentElement('afterend', favBtn);
    }
  }

  /* URL hash state for hand-written calculator pages (generated tools handle it themselves) */
  if (isTool && !doc.body.hasAttribute('data-hashsync')) {
    var fields = Array.prototype.filter.call(doc.querySelectorAll('main .card input, main .card select, main .card textarea'), function (e) {
      return e.id && e.type !== 'button' && e.type !== 'submit' && e.type !== 'checkbox' && e.type !== 'radio';
    });
    if (fields.length) {
      var saveHash = function () {
        var parts = fields.filter(function (e) { return e.value !== ''; }).map(function (e) { return e.id + '=' + encodeURIComponent(e.value); });
        try { history.replaceState(null, '', '#' + parts.join('&')); } catch (e) {}
      };
      var loadHash = function () {
        try {
          var h = location.hash.slice(1); if (h.indexOf('=') < 0) return;
          h.split('&').forEach(function (p) {
            var kv = p.split('='); var el = doc.getElementById(kv[0]);
            if (el && fields.indexOf(el) >= 0) {
              el.value = decodeURIComponent(kv[1] || '');
              el.dispatchEvent(new Event('input', { bubbles: true }));
              el.dispatchEvent(new Event('change', { bubbles: true }));
            }
          });
          doc.querySelectorAll('main .card button[onclick]').forEach(function (btn) { try { btn.click(); } catch (e) {} });
        } catch (e) {}
      };
      fields.forEach(function (e) { e.addEventListener('input', saveHash); e.addEventListener('change', saveHash); });
      loadHash(); window.addEventListener('hashchange', loadHash);
      var blur = doc.activeElement; if (blur && blur.blur) { try { blur.blur(); } catch (e) {} }
    }
  }

  /* one-line result note ("내 결과 한 줄 해설") */
  function nval(id) { var e = doc.getElementById(id); return e ? +e.value : NaN; }
  var NOTES = {
    wage: function () {
      var r = doc.getElementById('r'); if (!r || !r.textContent) return '';
      if (/주휴수당 0원/.test(r.textContent)) return '1주 소정근로시간이 15시간 미만이면 주휴수당은 없어요. 15시간 이상이면 주휴시간만큼 더 받을 수 있어요.';
      return '주휴수당이 포함된 세전 금액이에요. 4대보험·세금을 떼면 실수령은 더 적어요.';
    },
    bmi: function () {
      var h = nval('h'), w = nval('w'); if (!(h > 0 && w > 0)) return '';
      var b = w / Math.pow(h / 100, 2);
      if (b < 18.5) return 'BMI ' + b.toFixed(1) + '은 저체중 범위예요. 체중과 영양 상태를 함께 점검해 보세요.';
      if (b < 23) return 'BMI ' + b.toFixed(1) + '은 정상 범위예요. 근육량이 많으면 BMI가 높게 나올 수 있어요.';
      if (b < 25) return 'BMI ' + b.toFixed(1) + '은 비만 전단계(과체중)예요. 허리둘레와 체지방률을 함께 보세요.';
      return 'BMI ' + b.toFixed(1) + '은 ' + (b < 30 ? '1단계' : b < 35 ? '2단계' : '3단계') + ' 비만 범위예요. BMI는 참고 지표이고 건강 상태는 의료진과 상담하세요.';
    },
    'char-count': function () {
      var a = doc.getElementById('a'), d = doc.getElementById('d'); if (!a) return '';
      var n = +(a.textContent || '0').replace(/[^0-9]/g, ''), bt = d ? +(d.textContent || '0').replace(/[^0-9]/g, '') : 0;
      var t = n > 1000 ? '공백 포함 1,000자를 넘었어요. 지원 공고 기준(공백 포함/제외)을 확인하세요.' : n >= 500 ? '500~1,000자 구간이에요. 공백 제외 기준이면 숫자가 조금 달라져요.' : (n > 0 ? '500자 미만이에요. 자기소개서 기준이면 아직 여유가 있어요.' : '');
      if (bt > 90) t += (t ? ' ' : '') + '90바이트를 넘어 LMS로 발송될 수 있어요.';
      return t;
    },
    loan: function () {
      var p = nval('P'), r = nval('R') / 1200, n = nval('N'); if (!(p > 0 && n >= 1 && r >= 0)) return '';
      var m = r === 0 ? p / n : p * r * Math.pow(1 + r, n) / (Math.pow(1 + r, n) - 1);
      var ratio = (m * n - p) / p * 100;
      return ratio > 20 ? '총 이자가 원금의 ' + ratio.toFixed(1) + '%로 20%를 넘어요. 기간을 줄이거나 일부 상환을 검토해 보세요.' : '총 이자는 원금의 ' + ratio.toFixed(1) + '%예요. 중도상환수수료는 중도상환수수료 계산기로 확인하세요.';
    },
    netpay: function () {
      var nt = nval('nt');
      return nt >= 200000 ? '비과세 식대 월 20만 원을 반영했어요. 이보다 적게 넣었다면 과세 대상 급여가 늘어 세금이 조금 올라가요.' : '비과세 식대는 월 20만 원까지 가능해요. 식대를 따로 받는다면 비과세액을 넣어 보세요.';
    },
    severance: function () {
      var out = doc.getElementById('res'); if (!out || !out.textContent) return '';
      if (/1년 미만/.test(out.textContent)) return '재직 1년 미만이면 법정 퇴직금 대상이 아니에요.';
      return '상여금·연차수당은 1년치의 3개월분을 3개월 임금에 더했는지 확인하세요. 퇴직소득세는 별도예요.';
    },
    ltv: function () {
      var p = nval('p'), l = nval('l'), i = nval('i'), d = nval('d'); if (!(p > 0 && i > 0)) return '';
      var lv = l / p * 100, ds = d / i * 100;
      if (ds >= 40) return 'DSR이 ' + ds.toFixed(1) + '%로 40% 이상이에요. 다른 대출을 줄이면 추가 대출 여유가 생겨요.';
      if (lv >= 70) return 'LTV가 ' + lv.toFixed(1) + '%로 70% 이상이에요. 담보 여유와 DSR을 함께 확인하세요.';
      return 'LTV ' + lv.toFixed(1) + '%, DSR ' + ds.toFixed(1) + '%예요. 실제 한도는 지역·주택 수·은행 심사에 따라 달라요.';
    },
    sleep: function () {
      var w = doc.getElementById('w'); if (!w || !w.value) return '';
      return '성인 권장 수면은 7~9시간이에요. 5주기(7.5시간)가 그 가운데예요. 기상 시각을 바꾸면 다시 계산돼요.';
    }
  };
  var noteSlug = file.replace('.html', '');
  function addNote() {
    var fn = NOTES[noteSlug]; if (!fn) return;
    var txt = ''; try { txt = fn() || ''; } catch (e) { txt = ''; }
    var old = doc.getElementById('rnote'); if (old) old.remove();
    if (!txt) return;
    var host = doc.getElementById('out') || doc.querySelector('.result') || $('main .card .grid');
    if (!host) return;
    var p = doc.createElement('p'); p.id = 'rnote'; p.className = 'rnote'; p.textContent = txt;
    if (host.classList && host.classList.contains('grid')) host.insertAdjacentElement('afterend', p);
    else host.insertAdjacentElement('afterend', p);
  }
  if (NOTES[noteSlug]) {
    doc.addEventListener('input', function () { setTimeout(addNote, 0); }, true);
    doc.addEventListener('change', function () { setTimeout(addNote, 0); }, true);
    addNote();
  }
})();
