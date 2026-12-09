function __applyLogo(){var L=window.__LOGO_SRC;
 var a=document.getElementById('favIco'),b=document.getElementById('favTouch');
 if(a)a.href=L; if(b)b.href=L;
 var l=document.getElementById('ldLogo'); if(l&&!l.src) l.src=L;
 var m=document.getElementById('mLogoImg'); if(m&&!m.src) m.src=L;
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', __applyLogo); else __applyLogo();
