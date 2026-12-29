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

  // 4) 站内关键词搜索过滤（存在 #siteSearch 时生效）
  function searchFilter(){
    var box = document.getElementById('siteSearch');
    if(!box) return;
    var scope = document.querySelector('main');
    if(!scope) return;
    var items = [].slice.call(scope.querySelectorAll('.life-card, .route, .faq-item, .col, .card'));
    var empty = document.getElementById('searchEmpty');
    function run(){
      var k = box.value.trim().toLowerCase(), n = 0;
      items.forEach(function(it){
        var hit = !k || it.textContent.toLowerCase().indexOf(k) >= 0;
        it.style.display = hit ? '' : 'none';
        if(hit) n++;
      });
      if(empty) empty.style.display = (k && n === 0) ? '' : 'none';
    }
    box.addEventListener('input', run);
    run();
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
  });
})();
