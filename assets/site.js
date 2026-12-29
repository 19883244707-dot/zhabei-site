/* 闸北村公益站 · 公共渐进增强脚本（纯前端，无后端、不采集个人信息）
 * 包含：锚点平滑滚动、高对比长辈模式、阅读位置记忆、站内关键词搜索过滤。
 * 所有功能对缺失元素安全跳过，不影响原有内联脚本。
 */
(function(){
  'use strict';

  // 1) 页内锚点平滑滚动
  function smoothAnchors(){
    document.addEventListener('click', function(e){
      var a = e.target.closest && e.target.closest('a[href^="#"]');
      if(!a) return;
      var id = a.getAttribute('href');
      if(!id || id === '#') return;
      var el = document.querySelector(id);
      if(!el) return;
      e.preventDefault();
 el.scrollIntoView({behavior:'smooth', block:'start'});
      history.replaceState(null, '', id);
    });
  }

  // 2) 高对比长辈模式（本地记忆，不联网）
  function contrast(){
    var btn = document.getElementById('btnContrast');
    function apply(on){ document.body.classList.toggle('hi-contrast', on); }
    var saved = localStorage.getItem('zb_contrast') === '1';
    apply(saved);
    if(btn){
      btn.setAttribute('aria-pressed', saved ? 'true' : 'false');
      btn.onclick = function(){
        var on = !document.body.classList.contains('hi-contrast');
        apply(on);
        localStorage.setItem('zb_contrast', on ? '1' : '0');
        btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      };
    }
  }

  // 3) 阅读位置记忆：记录当前章节，下次进入提示“继续阅读”
  function lastSection(){
    var KEY = 'zb_last_section';
    var secs = [].slice.call(document.querySelectorAll('main section[id]'));
    if(!secs.length) return;
    function current(){
      var y = window.scrollY + 160, best = secs[0].id;
      secs.forEach(function(s){ if(s.offsetTop <= y) best = s.id; });
      return best;
    }
    var t;
    window.addEventListener('scroll', function(){
      clearTimeout(t);
      t = setTimeout(function(){ localStorage.setItem(KEY, current()); }, 300);
    }, {passive:true});

    if(location.hash) return;
    var saved = localStorage.getItem(KEY);
    if(!saved || !document.getElementById(saved)) return;
    var sec = document.getElementById(saved);
    var h2 = sec.querySelector('h2');
    var name = h2 ? h2.textContent.trim() : '该章节';
    var tip = document.createElement('div');
    tip.id = 'continueTip';
    tip.className = 'continue-tip';
    tip.innerHTML = '<span>上次浏览到「' + name + '」</span><button type="button">继续阅读</button>';
    document.body.appendChild(tip);
    var hide = function(){
      tip.classList.add('hide');
      setTimeout(function(){ if(tip.parentNode) tip.parentNode.removeChild(tip); }, 300);
    };
    tip.querySelector('button').onclick = function(){
      hide();
      sec.scrollIntoView({behavior:'smooth', block:'start'});
    };
    setTimeout(hide, 12000);
  }

  // 4) 站内关键词搜索过滤 + 命中词高亮（存在 #siteSearch 时生效）
  function searchFilter(){
    var box = document.getElementById('siteSearch');
    if(!box) return;
    var scope = document.querySelector('main');
    if(!scope) return;
    var items = [].slice.call(scope.querySelectorAll('.life-card, .route, .faq-item, .col, .card'));
    var empty = document.getElementById('searchEmpty');
    // 保存原始 HTML，便于过滤后重建高亮
    items.forEach(function(it){ if(!it.dataset.orig) it.dataset.orig = it.innerHTML; });

    function highlight(node, k){
      var walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
      var texts = [], t;
      while((t = walker.nextNode())) texts.push(t);
      texts.forEach(function(tn){
        if(!tn.nodeValue || !tn.nodeValue.trim()) return;
        var low = tn.nodeValue.toLowerCase();
        var idx = low.indexOf(k);
        if(idx < 0) return;
        var frag = document.createDocumentFragment();
        var rest = tn.nodeValue;
        while(rest.toLowerCase().indexOf(k) >= 0){
          var i = rest.toLowerCase().indexOf(k);
          if(i > 0) frag.appendChild(document.createTextNode(rest.slice(0, i)));
          var mark = document.createElement('mark');
          mark.textContent = rest.slice(i, i + k.length);
          frag.appendChild(mark);
          rest = rest.slice(i + k.length);
        }
        frag.appendChild(document.createTextNode(rest));
        tn.parentNode.replaceChild(frag, tn);
      });
    }

    function run(){
      var k = box.value.trim().toLowerCase(), n = 0;
      items.forEach(function(it){
        it.innerHTML = it.dataset.orig;
        var hit = !k || it.textContent.toLowerCase().indexOf(k) >= 0;
        it.style.display = hit ? '' : 'none';
        if(hit){ n++; if(k) highlight(it, k); }
      });
      if(empty) empty.style.display = (k && n === 0) ? '' : 'none';
    }
    box.addEventListener('input', run);
    run();
  }

  // 6) 图片灯箱预览（纯前端，遮罩放大，点击/关闭退出，支持左右切换）
  function lightbox(){
    var sel = '.gallery img, .gallery-grid img, .lyg-thumb img, .landmark-gallery img, .topic img, .cctv-video img';
    var imgs = [].slice.call(document.querySelectorAll(sel));
    if(!imgs.length) return;
    // 页面已有内联灯箱骨架与绑定逻辑时，复用其实现，不再另建一套
    if(document.getElementById('lightbox')) return;

    var box = document.getElementById('zbLightbox');
    if(!box){
      box = document.createElement('div');
      box.id = 'zbLightbox';
      box.className = 'lightbox';
      box.innerHTML =
        '<button type="button" class="lb-close" aria-label="关闭">×</button>' +
        '<button type="button" class="lb-nav lb-prev" aria-label="上一张">‹</button>' +
        '<button type="button" class="lb-nav lb-next" aria-label="下一张">›</button>' +
        '<img alt="预览图"><div class="lb-cap"></div>';
      document.body.appendChild(box);
      var st = document.createElement('style');
      st.textContent = '.lightbox{position:fixed;inset:0;z-index:100;background:rgba(15,30,28,.92);display:none;align-items:center;justify-content:center;padding:24px}';
      document.head.appendChild(st);
    }
    var img = box.querySelector('img'), cap = box.querySelector('.lb-cap');
    var cur = 0;
    function show(i){
      cur = (i + imgs.length) % imgs.length;
      var src = imgs[cur].dataset.src || imgs[cur].src;
      img.src = src;
      cap.textContent = (imgs[cur].alt || '') + (imgs.length > 1 ? ('　' + (cur + 1) + '/' + imgs.length) : '');
    }
    function open(i){ show(i); box.classList.add('open'); box.style.display = 'flex'; }
    function close(){ box.classList.remove('open'); box.style.display = 'none'; img.src = ''; }
    imgs.forEach(function(el, i){
      el.style.cursor = 'zoom-in';
      el.addEventListener('click', function(){ open(i); });
    });
    box.querySelector('.lb-close').onclick = close;
    box.querySelector('.lb-prev').onclick = function(e){ e.stopPropagation(); show(cur - 1); };
    box.querySelector('.lb-next').onclick = function(e){ e.stopPropagation(); show(cur + 1); };
    box.addEventListener('click', function(e){ if(e.target === box) close(); });
    document.addEventListener('keydown', function(e){
      if(box.style.display !== 'flex') return;
      if(e.key === 'Escape') close();
      if(e.key === 'ArrowLeft') show(cur - 1);
      if(e.key === 'ArrowRight') show(cur + 1);
    });
  }

  // 7) 章节滚动跟随高亮（scrollspy）
  function scrollspy(){
    var secs = [].slice.call(document.querySelectorAll('main section[id], section[id]'));
    if(!secs.length) return;
    var links = [].slice.call(document.querySelectorAll('nav a[href^="#"]'));
    var map = {};
    links.forEach(function(a){ var id = a.getAttribute('href').slice(1); map[id] = a; });
    var t;
    function onScroll(){
      clearTimeout(t);
      t = setTimeout(function(){
        var y = window.scrollY + 180, best = secs[0].id;
        secs.forEach(function(s){ if(s.offsetTop <= y) best = s.id; });
        links.forEach(function(a){ a.classList.remove('active'); });
        if(map[best]) map[best].classList.add('active');
      }, 120);
    }
    window.addEventListener('scroll', onScroll, {passive:true});
    onScroll();
  }

  // 8) 便民贴士（仓库化 tips.json 驱动；读取失败用内置兜底，不写空）
  function tipsRender(){
    var grid = document.getElementById('tipsGrid');
    if(!grid) return;
    var FALLBACK = [
      {icon:'🚗', title:'自驾导航', text:'地图搜索“二郎神文化遗迹公园 / 五龙口”即可定位村域片区。'},
      {icon:'📞', title:'便民热线', text:'政务咨询 12345、医疗急救 120、火警 119、报警 110。'},
      {icon:'🌧️', title:'出行看天气', text:'跨河平原水乡，雨天路面湿滑；官方预警以灌南县应急与气象部门发布为准。'}
    ];
    function render(list){
      grid.innerHTML = '';
      list.forEach(function(t){
        var d = document.createElement('div');
        d.className = 'life-card tip-card';
        d.innerHTML = '<b>' + (t.icon || '💡') + ' ' + (t.title || '') + '</b><p>' + (t.text || '') + '</p>';
        grid.appendChild(d);
      });
    }
    fetch('assets/tips.json').then(function(r){ if(!r.ok) throw new Error('http'); return r.json(); })
      .then(function(data){ render((data && data.tips) || FALLBACK); })
      .catch(function(){ render(FALLBACK); });
  }

  // 9) 心愿收藏（localStorage，仅存本地地标名称，不采集个人信息）
  function favorites(){
    var KEY = 'zb_favorites';
    var btns = [].slice.call(document.querySelectorAll('[data-fav]'));
    if(!btns.length) return;
    var list;
    try{ list = JSON.parse(localStorage.getItem(KEY) || '[]'); }catch(e){ list = []; }
    function save(){ try{ localStorage.setItem(KEY, JSON.stringify(list)); }catch(e){} }
    function paint(btn){
      var name = btn.getAttribute('data-fav');
      var on = list.indexOf(name) >= 0;
      btn.classList.toggle('fav-on', on);
      btn.textContent = on ? '★ 已收藏' : '☆ 收藏';
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    }
    var box = document.getElementById('favList');
    function refresh(){
      if(!box) return;
      box.innerHTML = '';
      if(!list.length){ box.innerHTML = '<p class="mat-note">还没有收藏，点卡片上的「☆ 收藏」即可加入本地心愿清单。</p>'; return; }
      list.forEach(function(name){
        var li = document.createElement('li');
        li.textContent = name;
        box.appendChild(li);
      });
    }
    btns.forEach(function(btn){
      paint(btn);
      btn.addEventListener('click', function(e){
        e.preventDefault();
        var name = btn.getAttribute('data-fav');
        var i = list.indexOf(name);
        if(i >= 0) list.splice(i, 1); else list.push(name);
        save(); paint(btn); refresh();
      });
    });
    refresh();
  }

  // 10) 二郎神杨戬两侧守护挂件（内联 SVG，上下漂浮，可关闭；偏好仅存本机浏览器）
  function yangjian(){
    var KEY = 'zb_yangjian';
    var saved = localStorage.getItem(KEY);
    var css = document.createElement('style');
    css.textContent =
      '#zbYangjian{position:fixed;top:30%;left:0;right:0;z-index:60;pointer-events:none}' +
      '#zbYangjian .yj{position:absolute;top:0;width:96px;pointer-events:auto;animation:yjFloat 4.2s ease-in-out infinite}' +
      '#zbYangjian .yj-left{left:10px}' +
      '#zbYangjian .yj-right{right:10px}' +
      '#zbYangjian .yj-inner{width:100%;display:block}' +
      '#zbYangjian .yj-right .yj-inner{transform:scaleX(-1)}' +
      '#zbYangjian .yj-close{position:absolute;top:-4px;right:-2px;width:20px;height:20px;border-radius:50%;border:1px solid rgba(1,82,147,.3);background:#fff;color:#015293;font-size:13px;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center;padding:0}' +
      '@keyframes yjFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-16px)}}' +
      '@media(max-width:900px){#zbYangjian .yj{width:64px}}' +
      '@media(max-width:560px){#zbYangjian .yj{width:52px;opacity:.72}}';
    document.head.appendChild(css);

    // 神将（杨戬）内联 SVG：手持三尖两刃刀，蓝金配色
    var SVG =
      '<svg viewBox="0 0 120 260" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
      '<defs><linearGradient id="yjCloak" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1c91d4"/><stop offset="1" stop-color="#015293"/></linearGradient></defs>' +
      // 三尖两刃刀（右侧外露）
      '<rect x="84" y="62" width="6" height="178" rx="2" fill="#7a5a26"/>' +
      '<rect x="76" y="54" width="22" height="7" rx="2" fill="#c8a24a"/>' +
      '<path d="M87 8 L94 36 L80 36 Z" fill="#e8f1f8" stroke="#c8a24a" stroke-width="1.3"/>' +
      '<path d="M81 30 L71 50 L83 42 Z" fill="#e8f1f8" stroke="#c8a24a" stroke-width="1.3"/>' +
      '<path d="M93 30 L103 50 L91 42 Z" fill="#e8f1f8" stroke="#c8a24a" stroke-width="1.3"/>' +
      '<circle cx="87" cy="54" r="3.4" fill="#c8a24a"/>' +
      // 披风
      '<path d="M26 92 Q14 162 22 238 L86 238 Q96 162 84 92 Z" fill="url(#yjCloak)"/>' +
      // 躯干铠甲
      '<path d="M36 98 L74 98 L78 172 L32 172 Z" fill="#015293"/>' +
      '<path d="M32 172 L78 172 L84 216 L26 216 Z" fill="#0e6fa8"/>' +
      '<circle cx="34" cy="102" r="10" fill="#1c91d4"/><circle cx="76" cy="102" r="10" fill="#1c91d4"/>' +
      '<path d="M55 102 L55 168" stroke="#c8a24a" stroke-width="2"/>' +
      // 手臂握刀
      '<path d="M38 112 L52 126 L48 138 L34 124 Z" fill="#f3d9b8"/>' +
      '<path d="M72 112 L60 124 L64 136 L78 124 Z" fill="#f3d9b8"/>' +
      // 头与长髯
      '<circle cx="53" cy="54" r="17" fill="#f3d9b8"/>' +
      '<path d="M41 58 Q53 94 65 58 Q59 66 53 66 Q47 66 41 58 Z" fill="#2f2f2f"/>' +
      '<circle cx="48" cy="50" r="2" fill="#2f2f2f"/><circle cx="58" cy="50" r="2" fill="#2f2f2f"/>' +
      // 神将盔
      '<path d="M36 42 Q53 20 70 42 L70 33 L36 33 Z" fill="#c8a24a"/>' +
      '<circle cx="53" cy="26" r="4" fill="#c8a24a"/>' +
      '<path d="M41 30 Q30 22 26 8" stroke="#c8a24a" stroke-width="2.4" fill="none" stroke-linecap="round"/>' +
      '<path d="M65 30 Q76 22 80 8" stroke="#c8a24a" stroke-width="2.4" fill="none" stroke-linecap="round"/>' +
      // 云纹底座
      '<ellipse cx="53" cy="242" rx="32" ry="8" fill="#bcdcf0" opacity=".55"/>' +
      '</svg>';

    function build(){
      var box = document.createElement('div');
      box.id = 'zbYangjian';
      box.innerHTML =
        '<figure class="yj yj-left"><div class="yj-inner">' + SVG + '</div><button type="button" class="yj-close" aria-label="关闭神将">×</button></figure>' +
        '<figure class="yj yj-right"><div class="yj-inner">' + SVG + '</div><button type="button" class="yj-close" aria-label="关闭神将">×</button></figure>';
      document.body.appendChild(box);

      // 重开入口挂到头部 ops 区，默认隐藏，仅在已关闭时出现
      var ops = document.querySelector('.masthead .ops') || document.querySelector('.ops');
      var reopen = document.createElement('button');
      reopen.type = 'button';
      reopen.id = 'btnYangjian';
      reopen.textContent = '神将';
      reopen.setAttribute('aria-label', '开启两侧神将');
      reopen.style.display = 'none';
      if(ops) ops.appendChild(reopen); else document.body.appendChild(reopen);

      function hide(){ box.style.display = 'none'; reopen.style.display = ''; }
      function show(){ box.style.display = ''; reopen.style.display = 'none'; }

      box.querySelectorAll('.yj-close').forEach(function(b){
        b.addEventListener('click', function(){
          localStorage.setItem(KEY, '0'); hide();
        });
      });
      reopen.addEventListener('click', function(){
        localStorage.setItem(KEY, '1'); show();
      });

      if(saved === '0') hide(); else show();
    }

    if(saved === '0'){
      // 已关闭：仍注入重开按钮，便于再次开启
      var ops0 = document.querySelector('.masthead .ops') || document.querySelector('.ops');
      var r0 = document.createElement('button');
      r0.type = 'button'; r0.id = 'btnYangjian'; r0.textContent = '神将';
      r0.setAttribute('aria-label', '开启两侧神将');
      if(ops0) ops0.appendChild(r0); else document.body.appendChild(r0);
      r0.addEventListener('click', function(){ localStorage.setItem(KEY, '1'); location.reload(); });
      return;
    }
    build();
  }

  // 5) 图片懒加载（lozad 开源库；仅对带 data-src 的图片生效，库缺失时原生 loading=lazy 兜底）
  function lazyLoad(){
    if(!window.lozad) return;
    var imgs=document.querySelectorAll('img[data-src]');
    if(!imgs.length) return;
    try{
      var observer=lozad(imgs,{rootMargin:'200px'});
      observer.observe();
    }catch(e){}
  }

  document.addEventListener('DOMContentLoaded', function(){
    smoothAnchors();
    contrast();
    lastSection();
    searchFilter();
    lazyLoad();
    lightbox();
    scrollspy();
    tipsRender();
    favorites();
    yangjian();
  });
})();
