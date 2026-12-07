(function () {
  'use strict';
  var D = window.BG_DATA || { minions: [], heroes: [], spells: [] };
  var ART = 'https://art.hearthstonejson.com/v1/';
  var KEY = 'bgtool.comps.v1';

  var RACES = { BEAST: '야수', DEMON: '악마', DRAGON: '용족', ELEMENTAL: '정령', MECHANICAL: '기계', MURLOC: '멀록', NAGA: '나가', PIRATE: '해적', QUILBOAR: '가시멧돼지', UNDEAD: '언데드', ABERRATION: '돌연변이', ALL: '모든 종족' };
  var RACE_ORDER = ['BEAST', 'DEMON', 'DRAGON', 'ELEMENTAL', 'MECHANICAL', 'MURLOC', 'PIRATE', 'QUILBOAR', 'UNDEAD', 'ABERRATION', 'NAGA', 'NONE'];
  var KEYWORDS = ['전투의 함성', '죽음의 메아리', '집결', '복수', '기선 제압', '턴이 끝날 때', '도발', '천상의 보호막', '환생', '질풍', '독소', '합체', '혈석', '주문'];

  var byId = {};
  D.minions.forEach(function (c) { c.kind = 'm'; byId[c.id] = c; });
  D.spells.forEach(function (c) { c.kind = 's'; byId[c.id] = c; });
  D.heroes.forEach(function (c) { c.kind = 'h'; byId[c.id] = c; });
  D.timewarp = D.timewarp || [];
  D.timewarp.forEach(function (c) { c.kind = c.k0; byId[c.id] = c; });
  D.trinkets = D.trinkets || [];
  D.trinkets.forEach(function (c) { c.kind = 'tr'; byId[c.id] = c; });
  D.darkgifts = D.darkgifts || [];
  D.darkgifts.forEach(function (c) { c.kind = 'dg'; byId[c.id] = c; });

  // 실제 등장 종족만 칩으로
  var raceSeen = {};
  D.minions.forEach(function (c) { (c.r.length ? c.r : ['NONE']).forEach(function (r) { raceSeen[r] = 1; }); });
  var raceList = RACE_ORDER.filter(function (r) { return raceSeen[r]; });

  function $(s, el) { return (el || document).querySelector(s); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function safeHtml(s) { return esc(s).replace(/&lt;(\/?)(b|i)&gt;/g, '<$1$2>'); }
  function plain(s) { return String(s || '').replace(/<[^>]+>/g, ''); }
  function raceName(r) { return r === 'NONE' ? '중립' : (RACES[r] || r); }
  function racesText(c) { return c.r && c.r.length ? c.r.map(raceName).join(' · ') : '중립'; }

  function imgOf(c, big) {
    if (c.kind === 'h' && c.im) return c.im;
    if (c.im) return c.im;
    if (c.kind === 'm') return ART + 'bgs/latest/koKR/256x/' + c.id + '.png';
    return ART + 'render/latest/koKR/256x/' + c.id + '.png';
  }
  function goldOf(c) {
    if (c.kind !== 'm') return imgOf(c);
    return c.gim || (ART + 'bgs/latest/koKR/256x/' + (c.gid || c.id) + '_triple.png');
  }
  function cardImg(c) { return filt.minions.gold ? goldOf(c) : imgOf(c); }
  // 그림마다 여백이 달라서, 보이는 카드가 일반 카드와 같은 크기·위치가 되게 맞춤 (실측값)
  // 일반(404x558, 카드 14~360), 공식 황금(375x518, 0~341), 대체 황금(256x388, 5~231)
  function cardBox(c, cls) {
    var src = cardImg(c), st = 'width:100%;left:0;top:0';
    return '<span class="cbox' + (cls ? ' ' + cls : '') + '"><img loading="lazy" data-id="' + c.id + '" src="' + src + '" style="' + st + '" alt="' + esc(c.n) + '"></span>';
  }
  function thumbOf(c) { return ART + '256x/' + c.id + '.jpg'; }

  // 카드 그림 종류별 실측값(몸통 좌우, 아래 끝) → 일반 카드(404x558, 몸통 36~348, 아래 504)에 맞춤
  // 375폭: 공식 황금 일부(15~328, 506) / 256폭: 대체 그림(19~224, 341) / 404폭: 공식 일반·황금(그대로)
  var CARD_FIT = { 375: [92.5, 5.2, -0.1], 256: [96.4, 1.75, -2.69] };
  document.addEventListener('load', function (e) {
    var t = e.target;
    if (t.tagName !== 'IMG' || !t.parentNode || !t.parentNode.classList || !t.parentNode.classList.contains('cbox')) return;
    var f = CARD_FIT[t.naturalWidth] || [100, 0, 0];
    t.style.width = f[0] + '%'; t.style.left = f[1] + '%'; t.style.top = f[2] + '%';
    t.classList.add('fit');
  }, true);

  // 이미지 실패 시 원화로 교체, 그것도 없으면 숨김
  document.addEventListener('error', function (e) {
    var t = e.target;
    if (t.tagName !== 'IMG') return;
    var id = t.getAttribute('data-id');
    // 황금 그림이 없으면 일반 카드 그림으로
    if (id && !t.getAttribute('data-fb') && byId[id] && t.src !== imgOf(byId[id])) { t.setAttribute('data-fb', '1'); t.style.width = '100%'; t.style.left = '0'; t.style.top = '0'; t.src = imgOf(byId[id]); }
    else if (id && t.getAttribute('data-fb') !== '2') { t.setAttribute('data-fb', '2'); t.src = ART + '256x/' + id + '.jpg'; }
    else t.style.visibility = 'hidden';
  }, true);

  // ---------- 저장 ----------
  function loadComps() {
    try { var v = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(v) ? v : []; }
    catch (e) { return []; }
  }
  var comps = loadComps();
  function saveComps() { localStorage.setItem(KEY, JSON.stringify(comps)); }
  function newId() { return 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function findComp(id) { for (var i = 0; i < comps.length; i++) if (comps[i].id === id) return comps[i]; return null; }
  function norm(c) {
    c.races = c.races || []; c.core = c.core || []; c.subs = c.subs || [];
    c.spells = c.spells || []; c.heroes = c.heroes || []; c.memo = c.memo || ''; c.name = c.name || '새 조합';
    return c;
  }

  function toast(msg) {
    var t = document.createElement('div'); t.className = 'toast'; t.textContent = msg;
    document.body.appendChild(t); setTimeout(function () { t.remove(); }, 1600);
  }

  // ---------- 행 그리기 ----------
  function rowHtml(c, extra) {
    var head, body = '';
    if (c.kind === 'm') {
      head = '<span class="tier">' + c.t + '</span>' + esc(c.n) +
        ' <span class="stat"><span class="atk">' + c.a + '</span>/<span class="hp">' + c.h + '</span></span>' +
        ' <span class="race">' + esc(racesText(c)) + '</span>' + (c.duo ? ' <span class="duo">듀오</span>' : '');
      body = '<div class="text">' + safeHtml(c.x) + '</div>' + (c.g ? '<div class="gold">' + safeHtml(c.g) + '</div>' : '');
    } else if (c.kind === 's') {
      head = '<span class="tier">' + c.t + '</span>' + esc(c.n) + ' <span class="race">비용 ' + c.c + '</span>';
      body = '<div class="text">' + safeHtml(c.x) + '</div>';
    } else {
      head = esc(c.n) + ' <span class="race">방어도 ' + c.ar + '</span>';
      body = '<div class="text"><b>' + esc(c.hp) + '</b> (' + c.hc + ') ' + safeHtml(c.hx) + '</div>'
    }
    return '<div class="art"><img loading="lazy" data-id="' + c.id + '" src="' + imgOf(c) + '"></div>' +
      '<div class="body"><div class="name">' + head + '</div>' + body + '</div>' + (extra || '');
  }

  // ---------- 도감(하수인/주문/영웅) ----------
  var filt = {
    minions: { q: '', tier: 0, race: '', kw: '', duo: false, duoOnly: false, gold: false },
    spells: { q: '', tier: 0 },
    heroes: { q: '' },
    timewarp: { q: '', tier: 0, race: '', kw: '' },
    trinkets: { q: '', tier: 0 },
    darkgifts: { q: '' }
  };

  function matchQ(c, q) {
    if (!q) return true;
    q = q.toLowerCase();
    return (c.n + ' ' + plain(c.x || '') + ' ' + plain(c.hx || '') + ' ' + (c.hp || '')).toLowerCase().indexOf(q) >= 0;
  }

  function filteredMinions(f) {
    return D.minions.filter(function (c) {
      if (f.duoOnly) { if (!c.duo) return false; }
      else if (!f.duo && c.duo) return false;
      if (f.tier && c.t !== f.tier) return false;
      if (f.race) {
        var rs = c.r.length ? c.r : ['NONE'];
        if (rs.indexOf(f.race) < 0 && rs.indexOf('ALL') < 0) return false;
      }
      if (f.kw && plain(c.x).indexOf(f.kw) < 0) return false;
      return matchQ(c, f.q);
    });
  }

  function chipsHtml(name, items, cur) {
    return '<div class="chips">' + items.map(function (it) {
      return '<button class="chip' + (String(cur) === String(it[0]) ? ' on' : '') + '" data-f="' + name + '" data-v="' + esc(it[0]) + '">' + esc(it[1]) + '</button>';
    }).join('') + '</div>';
  }

  // 한 줄짜리 선택 버튼 (기본값이 아니면 노랗게)
  function selHtml(name, label, items, cur) {
    return '<label class="fsel' + (cur ? ' on' : '') + '"><select data-sel="' + name + '">' + items.map(function (it) {
      return '<option value="' + esc(it[0]) + '"' + (String(cur) === String(it[0]) ? ' selected' : '') + '>' + esc(it[1]) + '</option>';
    }).join('') + '</select></label>';
  }

  function tierItems(max) { var a = [[0, '전체']]; for (var i = 1; i <= max; i++) a.push([i, i + '성']); return a; }

  function renderBrowse(tab, pickMode, listOnly) {
    var f = filt[tab], el = pickMode ? $('#pick-area') : $('#v-' + tab);
    var top = '<div class="search-row"><span class="search-wrap"><input class="search" type="search" placeholder="이름·효과 검색" value="' + esc(f.q) + '" data-q="' + tab + '">' +
      '<button class="search-x" data-act="freset">초기화</button></span>' +
'</div>';
    var list;
    if (tab === 'minions') {
      var duoV = f.duoOnly ? 'only' : (f.duo ? 'with' : '');
      top += '<div class="fsel-row">' +
        selHtml('tier', '단계', tierItems(7).map(function (x) { return [x[0] ? String(x[0]) : '', x[0] ? x[0] + '단계' : '단계']; }), f.tier ? String(f.tier) : '') +
        selHtml('race', '종족', [['', '종족']].concat(raceList.map(function (r) { return [r, raceName(r)]; })), f.race) +
        selHtml('kw', '효과', [['', '효과']].concat(KEYWORDS.map(function (k) { return [k, k]; })), f.kw) +
        selHtml('duo3', '듀오', [['', '듀오 제외'], ['with', '듀오 포함'], ['only', '듀오만']], duoV) +
        '</div>';
      list = filteredMinions(f);
      // 카드 탭에서는 주문도 함께 (조합에 하수인 넣을 때는 제외)
      if (!pickMode && !f.race && !f.duoOnly) {
        list = list.concat(D.spells.filter(function (c) {
          return (!f.tier || c.t === f.tier) && (!f.kw || plain(c.x).indexOf(f.kw) >= 0) && matchQ(c, f.q);
        }));
      }
    } else if (tab === 'timewarp') {
      top += '<div class="fsel-row">' +
        selHtml('tier', '단계', [['', '단계'], ['3', '3단계'], ['5', '5단계']], f.tier ? String(f.tier) : '') +
        selHtml('race', '종족', [['', '종족']].concat(raceList.map(function (r) { return [r, raceName(r)]; })), f.race) +
        selHtml('kw', '효과', [['', '효과']].concat(KEYWORDS.map(function (k) { return [k, k]; })), f.kw) +
        '</div>';
      list = D.timewarp.filter(function (c) {
        if (f.tier && c.t !== f.tier) return false;
        if (f.race) {
          if (c.kind !== 'm') return false;
          var rs = c.r.length ? c.r : ['NONE'];
          if (rs.indexOf(f.race) < 0 && rs.indexOf('ALL') < 0) return false;
        }
        if (f.kw && plain(c.x).indexOf(f.kw) < 0) return false;
        return matchQ(c, f.q);
      });
    } else if (tab === 'trinkets') {
      top += '<div class="fsel-row">' +
        selHtml('tier', '종류', [['', '하급·상급'], ['1', '하급 장신구'], ['2', '상급 장신구']], f.tier ? String(f.tier) : '') +
        '</div>';
      list = D.trinkets.filter(function (c) { return (!f.tier || c.t === f.tier) && matchQ(c, f.q); });
    } else if (tab === 'darkgifts') {
      list = D.darkgifts.filter(function (c) { return matchQ(c, f.q); });
    } else if (tab === 'spells') {
      top += chipsHtml('tier', tierItems(6), f.tier);
      list = D.spells.filter(function (c) { return (!f.tier || c.t === f.tier) && matchQ(c, f.q); });
    } else {
      list = D.heroes.filter(function (c) { return matchQ(c, f.q); });
    }
    var listHtml = '<div class="count">' + list.length + '개</div>' + (tab === 'heroes'
      ? '<div class="hgrid">' + list.map(function (c) {
          return '<button class="hcell" data-open="' + c.id + '"><span class="hpic"><img loading="lazy" data-id="' + c.id + '" src="' + imgOf(c) + '"></span><span class="hname">' + esc(c.n) + '</span></button>';
        }).join('') + '</div>'
      : tab === 'darkgifts'
      ? '<div class="dg-list">' + list.map(function (c) {
          return '<div class="dg-row"><b class="dg-name">' + esc(c.n) + '</b><span>' + safeHtml(c.x) + '</span></div>';
        }).join('') + '</div>'
      : tab === 'trinkets'
      ? [1, 2].map(function (lv) {
          var cs = list.filter(function (c) { return c.t === lv; });
          if (!cs.length) return '';
          return '<div class="tier-h"><span>' + (lv === 1 ? '하급' : '상급') + ' 장신구</span></div><div class="cgrid">' + cs.map(function (c) {
            return '<button class="ccell" data-open="' + c.id + '">' + cardBox(c) + (c.duo ? '<span class="duo-badge">D</span>' : '') + '</button>';
          }).join('') + '</div>';
        }).join('')
      : tierGrid(list, tab === 'timewarp' ? '시간왜곡' : '선술집'));
    if (tab === 'heroes') setTimeout(function () { list.forEach(function (c) { preload(heroImgs(c)); }); }, 300);
    if (listOnly) { el.querySelector('.browse-res').innerHTML = listHtml; return; }
    el.innerHTML = '<div class="browse-top" data-tab="' + tab + '">' + top + '</div><div class="browse-res">' + listHtml + '</div>';
  }

  // 단계별(1단계 선술집…) 카드 격자: 하수인 먼저, 그다음 주문
  function tierGrid(list, label) {
    var by = {};
    list.forEach(function (c) { (by[c.t] = by[c.t] || []).push(c); });
    return Object.keys(by).sort(function (a, b) { return a - b; }).map(function (t) {
      var cs = by[t].filter(function (c) { return c.kind === 'm'; }).concat(by[t].filter(function (c) { return c.kind === 's'; }));
      return '<div class="tier-h"><span>' + t + '단계 ' + (label || '선술집') + '</span></div><div class="cgrid">' + cs.map(function (c) {
        return '<button class="ccell" data-open="' + c.id + '">' + cardBox(c) + (c.duo ? '<span class="duo-badge">D</span>' : '') + '</button>';
      }).join('') + '</div>';
    }).join('');
  }

  // ---------- 상세 시트 ----------
  function openSheet(html) { $('#sheet-box').innerHTML = '<button class="sheet-close" data-close="1">✕</button>' + html; $('#sheet').classList.add('on'); $('#sheet-box').scrollTop = 0; }
  function closeSheet() { $('#sheet-box').classList.remove('tap-close'); $('#sheet').classList.remove('on'); $('#sheet-box').innerHTML = ''; pickCtx = null; }

  // 설명을 두 줄 안에 들어가게 글자 크기 줄이기
  function fitTwoLines() {
    document.querySelectorAll('.fit2').forEach(function (el) {
      if (!el.offsetParent) return;
      var size = 15;
      el.style.fontSize = size + 'px';
      while (size > 9 && el.scrollHeight > Math.ceil(size * 1.45 * 2) + 2) {
        size -= 0.5; el.style.fontSize = size + 'px';
      }
    });
  }

  // 그림 미리 받아두기 (팝업 열 때 깜빡임 방지)
  var pre = {};
  function preload(urls) {
    urls.forEach(function (u) {
      if (!u || pre[u]) return;
      var im = new Image(); im.decoding = 'async'; im.src = u; pre[u] = im;
    });
  }
  function heroImgs(c) {
    return [c.im, c.hpim || (c.hpid ? ART + 'render/latest/koKR/256x/' + c.hpid + '.png' : ''),
      c.bd ? (c.bd.im || ART + 'bgs/latest/koKR/256x/' + c.bd.id + '.png') : ''];
  }
  function whenLoaded(html, cb) {
    var urls = [], re = /src="([^"]+)"/g, m;
    while ((m = re.exec(html))) urls.push(m[1].replace(/&amp;/g, '&'));
    preload(urls);
    var waits = urls.map(function (u) {
      var im = pre[u];
      if (im.complete) return Promise.resolve();
      return (im.decode ? im.decode() : new Promise(function (ok) { im.onload = ok; })).catch(function () {});
    });
    var done = false;
    function go() { if (!done) { done = true; cb(); } }
    Promise.all(waits).then(go);
    setTimeout(go, 600);
  }

  var peekMode = false;
  function showDetail(html) {
    if (!peekMode) { whenLoaded(html, function () { openSheet(html); $('#sheet-box').classList.add('tap-close'); fitTwoLines(); }); return; }
    var pk = document.getElementById('peek');
    pk.querySelector('.peek-box').innerHTML = html;
    pk.classList.add('on');
  }
  function hidePeek() { var pk = document.getElementById('peek'); pk.classList.remove('on'); pk.querySelector('.peek-box').innerHTML = ''; }

  function openDetail(id) {
    var c = byId[id]; if (!c) return;
    var meta, text;
    if (c.kind === 'm') {
      meta = c.t + '성 · ' + racesText(c) + ' · ' + c.a + '/' + c.h + (c.duo ? ' · 듀오 전용' : '');
      text = '<div class="detail-text">' + (safeHtml(c.x) || '효과 없음') + '</div>' + (c.g ? '<div class="detail-gold"><b>황금</b> ' + safeHtml(c.g) + '</div>' : '');
    } else if (c.kind === 's') {
      meta = c.t + '성 주문 · 비용 ' + c.c;
      text = '<div class="detail-text">' + safeHtml(c.x) + '</div>';
    } else if (c.kind === 'h') {
      var hpImg = c.hpim || (c.hpid ? ART + 'render/latest/koKR/256x/' + c.hpid + '.png' : '');
      var bdImg = c.bd ? (c.bd.im || ART + 'bgs/latest/koKR/256x/' + c.bd.id + '.png') : '';
      showDetail('<div class="hero-detail"><span class="hero-pic"><img src="' + c.im + '"></span>' +
        '<div class="hero-name">' + esc(c.n) + '</div>' +
        '<div class="hero-hp-text fit2"><b>' + esc(c.hp) + '(' + c.hc + '):</b> ' + safeHtml(c.hx) + '</div>' +
        '<div class="hero-cards">' +
          (hpImg ? '<div class="hc"><div class="hc-label">영웅 능력</div><img src="' + hpImg + '"></div>' : '') +
          (bdImg ? '<div class="hc"><div class="hc-label">전장 전우</div><img src="' + bdImg + '"></div>' : '') +
        '</div></div>');
      fitTwoLines();
      return;
    }
    // 카드만 크게. 토큰·관련 카드(혈석 등)가 있으면 옆에 같이
    var toks = (c.tk || []).map(function (tid) {
      var tc = byId[tid];
      return tc ? cardBox(tc).replace(' loading="lazy"', '')
        : '<span class="cbox"><img src="' + ART + 'bgs/latest/koKR/256x/' + tid + '.png" style="width:100%;left:0;top:0"></span>';
    });
    showDetail('<div class="card-pop n' + (1 + toks.length) + '"><div class="cp">' + cardBox(c).replace(' loading="lazy"', '') + '</div>' +
      toks.map(function (t) { return '<div class="cp">' + t + '</div>'; }).join('') + '</div>');
  }

  // ---------- 조합 ----------
  var curComp = null, editing = false, pickCtx = null;

  function compSummary(p) {
    var cards = p.core.map(function (id) { return byId[id]; }).filter(Boolean);
    return cards;
  }

  function renderCompList() {
    var el = $('#v-comps');
    var html = '<div class="bar"><div class="grow"></div><button class="btn ghost" data-act="backup">백업</button><button class="btn" data-act="new">+ 새 조합</button></div>';
    if (!comps.length) html += '<div class="empty">저장된 조합이 없어요</div>';
    comps.slice().sort(function (a, b) { return (b.updated || 0) - (a.updated || 0); }).forEach(function (p) {
      norm(p);
      var cards = compSummary(p);
      html += '<button class="comp-card" data-comp="' + p.id + '"><div class="ttl">' + esc(p.name) + '</div>' +
        '<div class="sub">' + (p.races.length ? esc(p.races.map(raceName).join(' · ')) : '종족 미정') + ' · 핵심 ' + p.core.length + '장</div>' +
        (cards.length ? '<div class="thumbs">' + cards.map(function (c) { return '<img loading="lazy" data-id="' + c.id + '" src="' + thumbOf(c) + '">'; }).join('') + '</div>' : '') +
        '</button>';
    });
    el.innerHTML = html;
  }

  function slotList(p, field, label, addLabel) {
    var ids = p[field];
    var html = '<div class="sec"><div class="sec-h"><h3>' + label + ' <span class="race">' + ids.length + '</span></h3>' +
      (editing ? '<button class="add" data-add="' + field + '">+ ' + addLabel + '</button>' : '') + '</div>';
    if (!ids.length) html += '<div class="memo-view none">' + (editing ? '추가 버튼으로 넣어주세요' : '없음') + '</div>';
    else {
      html += '<div class="list">' + ids.map(function (id, i) {
        var c = byId[id];
        if (!c) return '<div class="row">알 수 없는 카드 (' + esc(id) + ')' + (editing ? '<button class="rm" data-rm="' + field + '" data-i="' + i + '">✕</button>' : '') + '</div>';
        var ctrl = editing ? '<button class="rm" data-rm="' + field + '" data-i="' + i + '">✕</button>' +
          '<span class="mv"><button data-mv="' + field + '" data-i="' + i + '" data-d="-1">▲</button><button data-mv="' + field + '" data-i="' + i + '" data-d="1">▼</button></span>' : '';
        return '<div class="slot"><button class="row" data-open="' + id + '">' + rowHtml(c) + '</button>' + ctrl + '</div>';
      }).join('') + '</div>';
    }
    return html + '</div>';
  }

  function memoSec(p, field, label, ph) {
    var v = p[field] || '';
    return '<div class="sec"><div class="sec-h"><h3>' + label + '</h3></div>' +
      (editing ? '<textarea class="memo" data-memo="' + field + '" placeholder="' + esc(ph) + '">' + esc(v) + '</textarea>'
        : '<div class="memo-view' + (v ? '' : ' none') + '">' + (v ? esc(v) : '없음') + '</div>') + '</div>';
  }

  function statSum(p) {
    var cs = p.core.map(function (id) { return byId[id]; }).filter(function (c) { return c && c.kind === 'm'; });
    if (!cs.length) return '';
    var a = 0, h = 0, tiers = {};
    cs.forEach(function (c) { a += c.a; h += c.h; tiers[c.t] = (tiers[c.t] || 0) + 1; });
    var tt = Object.keys(tiers).sort().map(function (t) { return t + '성 ' + tiers[t]; }).join(', ');
    return '<div class="sum"><span>기본 능력치 합 <b>' + a + '/' + h + '</b></span><span>' + tt + '</span></div>';
  }

  function renderCompDetail() {
    var p = norm(curComp);
    var el = $('#v-comps');
    var title = editing
      ? '<input class="t" data-name="1" value="' + esc(p.name) + '"><button class="del-x" data-act="del">✕</button>'
      : '<span class="t">' + esc(p.name) + '</span>';
    var html = '<div class="cd-head"><button class="back" data-act="back">‹</button><div class="cd-title">' + title + '</div>' +
      '<button class="edit-btn' + (editing ? ' on' : '') + '" data-act="edit">' + (editing ? '완료' : '수정') + '</button></div>';

    html += '<div class="sec" style="margin-top:6px">';
    if (editing) {
      html += '<div class="chips">' + raceList.filter(function (r) { return r !== 'NONE'; }).map(function (r) {
        return '<button class="chip' + (p.races.indexOf(r) >= 0 ? ' on' : '') + '" data-race="' + r + '">' + raceName(r) + '</button>';
      }).join('') + '</div>';
    } else {
      html += '<div class="race-line">' + (p.races.length ? esc(p.races.map(raceName).join(' · ')) : '종족 미정') + '</div>';
    }
    html += statSum(p) + '</div>';

    html += memoSec(p, 'memo', '조합 설명', '어떤 방향인지, 언제 가는지');
    html += slotList(p, 'core', '완성 보드', '하수인');
    html += slotList(p, 'subs', '거쳐가는 하수인 · 대체 카드', '하수인');
    html += slotList(p, 'spells', '함께 쓰는 주문', '주문');
    html += slotList(p, 'heroes', '잘 맞는 영웅', '영웅');
    html += memoSec(p, 'plan', '운영 순서', '예) 3턴 2성업, 5턴 4성...\n능력치 키우는 법');
    el.innerHTML = html;
  }

  function showComps() { curComp ? renderCompDetail() : renderCompList(); }

  function touch() { if (curComp) { curComp.updated = Date.now(); saveComps(); } }

  // 카드 고르기
  var FIELD_TAB = { core: 'minions', subs: 'minions', spells: 'spells', heroes: 'heroes' };
  function openPicker(field) {
    pickCtx = { field: field, tab: FIELD_TAB[field] };
    openSheet('<div id="pick-area" class="pick-list"></div>');
    renderBrowse(pickCtx.tab, true);
  }
  function pickCard(id) {
    var arr = curComp[pickCtx.field];
    if (pickCtx.field === 'core' && arr.length >= 7) { toast('완성 보드는 7장까지예요'); return; }
    arr.push(id); touch();
    toast(byId[id].n + ' 추가');
    renderCompDetail();
  }

  // 백업
  function backupMenu() {
    openSheet('<div class="detail-name" style="margin-bottom:10px">백업</div>' +
      '<button class="menu-btn" data-act="export">파일로 내보내기</button>' +
      '<button class="menu-btn" data-act="import">파일에서 가져오기 (기존 조합에 추가)</button>' +
      '<div class="used-in">조합은 이 기기 브라우저에 저장돼요. PC와 폰을 옮길 때 내보낸 파일을 다른 쪽에서 가져오세요.</div>');
  }
  function doExport() {
    var blob = new Blob([JSON.stringify({ app: 'bgtool', v: 1, comps: comps }, null, 1)], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = '전장노트_' + new Date().toISOString().slice(0, 10) + '.json';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
  }
  function doImport(file) {
    var r = new FileReader();
    r.onload = function () {
      try {
        var d = JSON.parse(r.result);
        var list = Array.isArray(d) ? d : d.comps;
        if (!Array.isArray(list)) throw 0;
        var have = {}; comps.forEach(function (c) { have[c.id] = c; });
        var added = 0, updated = 0;
        list.forEach(function (c) {
          if (!c || !c.id) return;
          norm(c);
          if (have[c.id]) { if ((c.updated || 0) > (have[c.id].updated || 0)) { comps[comps.indexOf(have[c.id])] = c; updated++; } }
          else { comps.push(c); added++; }
        });
        saveComps(); closeSheet(); curComp = null; editing = false; renderCompList();
        toast('추가 ' + added + ' · 갱신 ' + updated);
      } catch (e) { toast('파일을 읽을 수 없어요'); }
    };
    r.readAsText(file);
  }


  // ---------- 공략 ----------
  var G = window.BG_GUIDES || { list: [] };
  var curGuide = null;
  var TIER_COLOR = { S: '#ff7a59', A: '#f3c969', B: '#8fc1e3' };

  function guideText(s) {
    return esc(s).replace(/\{\{([A-Za-z0-9_]+)\}\}/g, function (m, id) {
      var c = byId[id];
      return '<button class="cardlink" data-open="' + id + '">' + esc(c ? c.n : id) + '</button>';
    });
  }
  function guidePlain(s) {
    return String(s).replace(/\{\{([A-Za-z0-9_]+)\}\}/g, function (m, id) { return byId[id] ? byId[id].n : id; });
  }
  function tierBadge(t) { return '<span class="gtier" style="background:' + (TIER_COLOR[t] || '#888') + '">' + t + '</span>'; }

  function renderGuideList() {
    var html = '';
    if ((G.systems || []).length) {
      html += '<div class="sec-h" style="margin-top:4px"><h3>게임 시스템</h3></div>';
      G.systems.forEach(function (g) {
        html += '<button class="comp-card" data-guide="' + g.id + '"><div class="ttl">' + esc(g.name) + '</div><div class="sub">' + esc(g.summary) + '</div></button>';
      });
    }
    html += '<div class="gsrc" style="margin-top:14px">조합 공략 · ' + esc(G.source) + ' · ' + esc(G.season) + ' · ' + esc(G.fetched) + ' 기준</div>';
    ['S', 'A', 'B'].forEach(function (t) {
      var list = G.list.filter(function (g) { return g.tier === t; });
      if (!list.length) return;
      html += '<div class="sec-h" style="margin-top:14px"><h3>' + tierBadge(t) + ' 티어</h3></div>';
      list.forEach(function (g) {
        html += '<button class="comp-card" data-guide="' + g.id + '"><div class="ttl">' + esc(g.name) + '</div>' +
          '<div class="sub">' + esc(g.summary) + ' · 난이도 ' + esc(g.diff) + '</div>' +
          '<div class="gthumbs">' + g.core.map(function (id) { var c = byId[id]; return c ? '<img loading="lazy" data-id="' + id + '" src="' + imgOf(c) + '">' : ''; }).join('') + '</div></button>';
      });
    });
    $('#v-guides').innerHTML = html;
  }

  function cardRows(ids) {
    return '<div class="cgrid">' + ids.map(function (id) {
      var c = byId[id];
      if (!c) return '<span class="ccell"><span class="cbox"><img loading="lazy" src="' + ART + 'bgs/latest/koKR/256x/' + id + '.png"></span></span>';
      return '<button class="ccell" data-open="' + id + '">' + cardBox(c) + '</button>';
    }).join('') + '</div>';
  }

  function renderGuideDetail() {
    var g = curGuide;
    if (g.sections) {
      var sh = '<div class="cd-head"><button class="back" data-act="gback">‹</button><div class="cd-title"><span class="t">' + esc(g.name) + '</span></div></div>' +
        '<div class="memo-view" style="margin-top:4px">' + esc(g.summary) + '</div>';
      g.sections.forEach(function (sec) {
        sh += '<div class="sec"><div class="sec-h"><h3>' + esc(sec.h) + '</h3></div><ul class="how">' +
          sec.text.map(function (t) { return '<li>' + guideText(t) + '</li>'; }).join('') + '</ul>' +
          (sec.cards ? cardRows(sec.cards) : '') + '</div>';
      });
      $('#v-guides').innerHTML = sh;
      return;
    }
    var html = '<div class="cd-head"><button class="back" data-act="gback">‹</button><div class="cd-title"><span class="t">' + esc(g.name) + '</span></div>' +
      '<button class="edit-btn" data-act="gsave">내 조합에 저장</button></div>' +
      '<div class="sum">' + tierBadge(g.tier) + '<span>난이도 <b>' + esc(g.diff) + '</b></span><span>' + esc(g.en) + '</span></div>' +
      '<div class="memo-view" style="margin-top:8px">' + esc(g.summary) + '</div>';
    html += '<div class="sec"><div class="sec-h"><h3>운영법</h3></div><ol class="how">' + g.how.map(function (s) { return '<li>' + guideText(s) + '</li>'; }).join('') + '</ol></div>';
    html += '<div class="sec"><div class="sec-h"><h3>이럴 때 간다</h3></div><div class="memo-view">' + guideText(g.commit) + '</div></div>';
    html += '<div class="sec"><div class="sec-h"><h3>핵심 카드</h3></div>' + cardRows(g.core) + '</div>';
    if (g.addon.length) html += '<div class="sec"><div class="sec-h"><h3>같이 쓰면 좋은 카드</h3></div>' + cardRows(g.addon) + '</div>';
    html += '<div class="sec"><div class="sec-h"><h3>시작 카드</h3></div><div class="memo-view">' + g.enablers.map(function (id) { return guideText('{{' + id + '}}'); }).join(', ') + '</div></div>';
    $('#v-guides').innerHTML = html;
  }

  function saveGuideAsComp(g) {
    var core = g.core.filter(function (id) { return byId[id] && byId[id].kind === 'm'; }).slice(0, 7);
    var subs = g.addon.filter(function (id) { return byId[id] && byId[id].kind === 'm'; });
    var c = norm({
      id: newId(), name: g.name, races: g.races.slice(), core: core, subs: subs,
      memo: guidePlain(g.summary) + '\n\n' + g.how.map(function (s, i) { return (i + 1) + '. ' + guidePlain(s); }).join('\n'),
      plan: '이럴 때 간다: ' + guidePlain(g.commit), updated: Date.now()
    });
    comps.push(c); saveComps();
    toast('조합 탭에 저장했어요');
  }


  // ---------- 꾹 눌러 미리보기 ----------
  var pressT = null, pressEl = null, pressX = 0, pressY = 0, peeking = false, swallowClick = false;
  var swapPic = null;
  function endPress() {
    clearTimeout(pressT); pressT = null; pressEl = null;
    if (swapPic) {
      document.querySelectorAll('.hp-swap').forEach(function (o) { o.remove(); });
      swapPic.classList.remove('swapped'); swapPic = null;
    }
    if (peeking) { peeking = false; hidePeek(); }
  }
  document.addEventListener('pointerdown', function (e) {
    var t = e.target.closest('[data-open]');
    if (!t || (e.pointerType === 'mouse' && e.button !== 0)) return;
    pressEl = t; pressX = e.clientX; pressY = e.clientY; swallowClick = false;
    clearTimeout(pressT);
    pressT = setTimeout(function () {
      if (!pressEl) return;
      peeking = true; swallowClick = true;
      var hc = byId[pressEl.getAttribute('data-open')];
      if (pressEl.classList.contains('hcell') && hc && (hc.hpim || hc.hpid)) {
        // 영웅 칸: 초상화 자리에서 영웅 능력 카드로 바꿔 보여주기
        var pic = pressEl.querySelector('.hpic');
        var ov = document.createElement('img');
        ov.className = 'hp-swap';
        ov.src = hc.hpim || (ART + 'render/latest/koKR/256x/' + hc.hpid + '.png');
        // 초상화 자리를 중심으로 크게 (화면 밖으로 나가지 않게)
        var r = pic.getBoundingClientRect();
        var w = Math.min(260, window.innerWidth * 0.62);
        var cx = r.left + r.width * 0.4555, cy = r.top + r.height / 2;
        var left = Math.max(8, Math.min(window.innerWidth - w - 8, cx - w / 2));
        ov.style.width = w + 'px';
        ov.style.left = left + 'px';
        ov.style.top = Math.max(8, cy - w * 0.75) + 'px';
        document.body.appendChild(ov); pic.classList.add('swapped');
        swapPic = pic;
        return;
      }
      peekMode = true; openDetail(pressEl.getAttribute('data-open')); peekMode = false;
    }, 380);
  });
  document.addEventListener('pointermove', function (e) {
    if (pressEl && !peeking && (Math.abs(e.clientX - pressX) > 8 || Math.abs(e.clientY - pressY) > 8)) endPress();
  });
  document.addEventListener('pointerup', endPress);
  document.addEventListener('pointercancel', endPress);
  window.addEventListener('blur', endPress);
  document.addEventListener('contextmenu', function (e) { if (e.target.closest('[data-open]')) e.preventDefault(); });
  // 꾹 누른 뒤 손을 뗄 때 생기는 클릭은 무시
  document.addEventListener('click', function (e) {
    if (swallowClick) { swallowClick = false; e.stopPropagation(); e.preventDefault(); }
  }, true);

  // ---------- 이벤트 ----------
  // 황금 토글: 목록을 다시 그리지 않고, 새 그림이 다 받아진 칸부터 바꿔치기 (깜빡임 방지)
  function goldStyle(c) { return ['100%', '0', '0']; }
  function swapGold() {
    var vh = window.innerHeight;
    document.querySelectorAll('#v-minions .ccell img, #v-timewarp .ccell img').forEach(function (img) {
      var c = byId[img.getAttribute('data-id')]; if (!c) return;
      var src = cardImg(c), st = goldStyle(c);
      function apply() {
        var p = pre[src], f = (p && p.naturalWidth && CARD_FIT[p.naturalWidth]) || (p && p.naturalWidth ? [100, 0, 0] : null);
        img.removeAttribute('data-fb');
        if (f) { img.style.width = f[0] + '%'; img.style.left = f[1] + '%'; img.style.top = f[2] + '%'; img.classList.add('fit'); }
        else img.classList.remove('fit');
        img.src = src;
      }
      var r = img.getBoundingClientRect();
      if (r.bottom < -vh || r.top > vh * 2) { apply(); return; }   // 화면 밖은 바로
      preload([src]);
      var im = pre[src];
      if (im.complete) apply();
      else (im.decode ? im.decode() : new Promise(function (ok) { im.onload = ok; })).then(apply, apply);
    });
  }

  var curTab = 'home', lastGuideKey = null;
  var MENU = [
    ['heroes', '영웅'], ['minions', '카드'], ['timewarp', '시간왜곡'],
    ['darkgifts', '어둠의 선물'], ['trinkets', '장신구'], ['comps', '조합'], ['guides', '공략']
  ];
  // 홈 메뉴 7개가 스크롤 없이 화면 높이에 딱 맞게 칸을 나눔
  function fitHome() {
    var g = document.querySelector('#v-home .home-grid'); if (!g || !g.offsetParent) return;
    var avail = window.innerHeight - document.getElementById('top').offsetHeight - 24;
    var h = Math.max(48, Math.min(96, Math.floor(avail / MENU.length)));
    var w = Math.min(g.clientWidth, 400);
    g.querySelectorAll('.home-tile').forEach(function (t) {
      t.style.height = h + 'px';
      var img = t.querySelector('.home-plq');
      // 그림(320x82)의 위아래 빈칸을 빼고 칸 높이에 맞춤
      var ih = Math.min(h * 1.3, w * 82 / 320);
      img.style.height = ih + 'px'; img.style.width = (ih * 320 / 82) + 'px';
      t.querySelector('.home-lb').style.fontSize = Math.max(13, Math.min(18, Math.round(ih * 0.2))) + 'px';
    });
  }
  window.addEventListener('resize', fitHome);
  function renderHome() {
    $('#v-home').innerHTML = '<div class="home-grid">' + MENU.map(function (m) {
      return '<button class="home-tile' + (m[2] ? ' half' : '') + '" data-tab="' + m[0] + '"><img class="home-plq" src="plaque.svg" alt=""><span class="home-lb">' + m[1] + '</span></button>';
    }).join('') + '</div>';
  }
  function syncGoldTg() {
    var g = document.getElementById('gold-tg');
    g.classList.toggle('on', !!filt.minions.gold);
    g.style.display = (curTab === 'minions' || curTab === 'timewarp') ? 'flex' : 'none';
  }
  function setTab(tab) {
    curTab = tab;
    syncGoldTg();
    var mi = MENU.filter(function (m) { return m[0] === tab; })[0];
    $('#brand-t').textContent = mi ? mi[1] : '전장노트';
    $('#home-btn').style.display = tab === 'home' ? 'none' : 'flex';
    document.documentElement.classList.toggle('home-on', tab === 'home');
    document.documentElement.classList.add('parch');
    document.querySelectorAll('.view').forEach(function (v) { v.classList.toggle('on', v.id === 'v-' + tab); });
    if (tab === 'home') { if (!$('#v-home').innerHTML) renderHome(); fitHome(); }
    else if (tab === 'comps') showComps();
    else if (tab === 'guides') {
      // 같은 화면이면 다시 그리지 않음
      var gk = curGuide ? curGuide.id : '_list';
      if (lastGuideKey !== gk || !$('#v-guides').innerHTML) { lastGuideKey = gk; curGuide ? renderGuideDetail() : renderGuideList(); }
    }
    else if (!document.getElementById('v-' + tab).innerHTML) renderBrowse(tab);
    window.scrollTo(0, 0);
  }

  document.addEventListener('click', function (e) {
    // 카드·영웅 보기 팝업은 아무 데나 한 번 더 누르면 닫힘
    if (e.target.closest('#sheet-box.tap-close')) { closeSheet(); return; }
    var t = e.target.closest('button, .sheet-bg');
    if (!t) return;
    if (t.classList.contains('sheet-bg') || t.hasAttribute('data-close')) { closeSheet(); return; }
    var inPick = !!t.closest('#pick-area');

    if (t.hasAttribute('data-tab') && !t.closest('.browse-top')) { setTab(t.getAttribute('data-tab')); return; }

    if (t.id === 'gold-tg') {
      filt.minions.gold = !filt.minions.gold;
      syncGoldTg();
      if (curTab === 'minions' || curTab === 'timewarp') swapGold();
      return;
    }
    if (t.hasAttribute('data-f')) {
      var tab = t.closest('.browse-top').getAttribute('data-tab'), k = t.getAttribute('data-f'), v = t.getAttribute('data-v');
      var f = filt[tab];
      if (k === 'tier') f.tier = +v;
      else if (k === 'duo') { f.duo = !f.duo; if (!f.duo) f.duoOnly = false; }
      else if (k === 'duoOnly') { f.duoOnly = !f.duoOnly; if (f.duoOnly) f.duo = true; }

      else f[k] = v;
      renderBrowse(tab, inPick);
      return;
    }
    if (t.hasAttribute('data-open')) {
      var id = t.getAttribute('data-open');
      if (inPick && pickCtx) pickCard(id); else openDetail(id);
      return;
    }
    if (t.hasAttribute('data-guide')) {
      var gid = t.getAttribute('data-guide');
      curGuide = G.list.concat(G.systems || []).filter(function (g) { return g.id === gid; })[0]; lastGuideKey = gid; renderGuideDetail(); window.scrollTo(0, 0); return;
    }
    if (t.hasAttribute('data-comp')) { curComp = findComp(t.getAttribute('data-comp')); editing = false; renderCompDetail(); window.scrollTo(0, 0); return; }
    if (t.hasAttribute('data-add')) { openPicker(t.getAttribute('data-add')); return; }
    if (t.hasAttribute('data-rm')) { curComp[t.getAttribute('data-rm')].splice(+t.getAttribute('data-i'), 1); touch(); renderCompDetail(); return; }
    if (t.hasAttribute('data-mv')) {
      var arr = curComp[t.getAttribute('data-mv')], i = +t.getAttribute('data-i'), j = i + (+t.getAttribute('data-d'));
      if (j >= 0 && j < arr.length) { var x = arr[i]; arr[i] = arr[j]; arr[j] = x; touch(); renderCompDetail(); }
      return;
    }
    if (t.hasAttribute('data-race')) {
      var r = t.getAttribute('data-race'), rs = curComp.races, ix = rs.indexOf(r);
      if (ix >= 0) rs.splice(ix, 1); else rs.push(r);
      touch(); renderCompDetail(); return;
    }
    var act = t.getAttribute('data-act');
    if (act === 'freset') {
      var rt = t.closest('.browse-top').getAttribute('data-tab'), rf = filt[rt];
      rf.q = ''; if ('tier' in rf) { rf.tier = 0; } if ('race' in rf) { rf.race = ''; rf.kw = ''; rf.duo = false; rf.duoOnly = false; }
      renderBrowse(rt, !!t.closest('#pick-area'));
      return;
    }
    if (act === 'qclear') {
      var inp = t.parentNode.querySelector('.search'), qt = inp.getAttribute('data-q');
      filt[qt].q = ''; inp.value = ''; t.classList.remove('on');
      renderBrowse(qt, !!t.closest('#pick-area'), true);
      return;
    }
    if (act === 'new') {
      curComp = norm({ id: newId(), name: '새 조합', updated: Date.now() });
      comps.push(curComp); saveComps(); editing = true; renderCompDetail(); window.scrollTo(0, 0);
    } else if (act === 'back') { curComp = null; editing = false; renderCompList(); }
    else if (act === 'edit') { editing = !editing; touch(); renderCompDetail(); }
    else if (act === 'del') {
      if (confirm('"' + curComp.name + '" 조합을 삭제할까요?')) {
        comps.splice(comps.indexOf(curComp), 1); saveComps(); curComp = null; editing = false; renderCompList();
      }
    }
    else if (act === 'buddy') { var bc = document.getElementById('buddy-card'); if (bc) bc.classList.toggle('on'); }
    else if (act === 'gback') { curGuide = null; lastGuideKey = '_list'; renderGuideList(); window.scrollTo(0, 0); }
    else if (act === 'gsave') saveGuideAsComp(curGuide);
    else if (act === 'backup') backupMenu();
    else if (act === 'export') doExport();
    else if (act === 'import') $('#file-in').click();
  });

  document.addEventListener('input', function (e) {
    var t = e.target;
    if (t.hasAttribute('data-q')) {
      var tab = t.getAttribute('data-q');
      filt[tab].q = t.value;
      renderBrowse(tab, !!t.closest('#pick-area'), true);
    } else if (t.hasAttribute('data-name') && curComp) { curComp.name = t.value; touch(); }
    else if (t.hasAttribute('data-memo') && curComp) {
      curComp[t.getAttribute('data-memo')] = t.value; touch();
      t.style.height = 'auto'; t.style.height = t.scrollHeight + 'px';
    }
  });

  document.addEventListener('change', function (e) {
    var t = e.target; if (!t.hasAttribute('data-sel')) return;
    var top = t.closest('.browse-top'); if (!top) return;
    var tab = top.getAttribute('data-tab'), f = filt[tab], k = t.getAttribute('data-sel'), v = t.value;
    if (k === 'tier') f.tier = v ? +v : 0;
    else if (k === 'duo3') { f.duo = v !== ''; f.duoOnly = v === 'only'; }
    else f[k] = v;
    renderBrowse(tab, !!t.closest('#pick-area'));
  });

  $('#file-in').addEventListener('change', function () { if (this.files[0]) doImport(this.files[0]); this.value = ''; });

  // 맨 위로 버튼
  var topBtn = document.getElementById('to-top');
  function syncTop() { topBtn.classList.toggle('on', window.scrollY > 400); }
  window.addEventListener('scroll', syncTop, { passive: true });
  topBtn.addEventListener('click', function () { window.scrollTo({ top: 0, behavior: 'smooth' }); });

  // 새로고침해도 보던 화면 유지
  var VIEW_KEY = 'bgtool.view.v1';
  function saveView() {
    try {
      localStorage.setItem(VIEW_KEY, JSON.stringify({
        tab: curTab, comp: curComp ? curComp.id : null, editing: editing,
        guide: curGuide ? curGuide.id : null, filt: filt, y: window.scrollY
      }));
    } catch (e) {}
  }
  window.addEventListener('pagehide', saveView);
  window.addEventListener('beforeunload', saveView);
  document.addEventListener('visibilitychange', function () { if (document.hidden) saveView(); });

  (function restoreView() {
    var v = null;
    try { v = JSON.parse(localStorage.getItem(VIEW_KEY) || 'null'); } catch (e) {}
    if (!v || !v.tab || !document.getElementById('v-' + v.tab)) { setTab('home'); return; }
    if (v.filt) Object.keys(filt).forEach(function (k) { if (v.filt[k]) Object.keys(filt[k]).forEach(function (f) { if (f in v.filt[k]) filt[k][f] = v.filt[k][f]; }); });
    if (v.comp) { curComp = findComp(v.comp); editing = !!(curComp && v.editing); }
    if (v.guide) curGuide = G.list.concat(G.systems || []).filter(function (g) { return g.id === v.guide; })[0] || null;
    setTab(v.tab);
    var y = v.y || 0;
    window.scrollTo(0, y);
    setTimeout(function () { window.scrollTo(0, y); }, 300);
  })();
})();
