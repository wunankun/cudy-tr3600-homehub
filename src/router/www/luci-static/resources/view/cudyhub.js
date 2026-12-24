'use strict';
'require view';
'require rpc';
'require ui';

const statusCall = rpc.declare({ object: 'cudyhub', method: 'status' });
const scanCall = rpc.declare({ object: 'cudyhub', method: 'scan' });
const change = rpc.declare({ object: 'cudyhub', method: 'change', params: ['op', 'value', 'extra'] });

const css = `body[data-page="admin-homehub"]{padding:0!important;overflow-x:hidden;background:#f5f5f5;color:#111111}
:root[data-darkmode="true"] body[data-page="admin-homehub"]{background:#f5f5f5;color:#111111}
body[data-page="admin-homehub"]>header,body[data-page="admin-homehub"]>footer{display:none!important}
body[data-page="admin-homehub"] #maincontent{max-width:none!important;width:100%!important;margin:0!important;padding:0!important}
body[data-page="admin-homehub"] #view{width:100%}
#ch{--ch-bg:#f5f5f5;--ch-surface:#ffffff;--ch-surface-2:#fafafa;--ch-surface-3:#f0f0f0;--ch-text:#111111;--ch-text-2:#3d3d3d;--ch-muted:#737373;--ch-line:#111111;--ch-line-soft:#dedede;--ch-line-strong:#adadad;--ch-ok:#1f9d55;--ch-warn:#d9a300;--ch-err:#d14343;--ch-radius:12px;color-scheme:light;min-height:100vh;min-height:100dvh;color:var(--ch-text);background:var(--ch-bg);font:14px/1.55 -apple-system,BlinkMacSystemFont,"SF Pro Text","PingFang SC","Microsoft YaHei",sans-serif;-webkit-font-smoothing:antialiased}
:root[data-darkmode="true"] #ch{--ch-bg:#f5f5f5;--ch-surface:#ffffff;--ch-surface-2:#fafafa;--ch-surface-3:#f0f0f0;--ch-text:#111111;--ch-text-2:#3d3d3d;--ch-muted:#737373;--ch-line:#111111;--ch-line-soft:#dedede;--ch-line-strong:#adadad;--ch-ok:#1f9d55;--ch-warn:#d9a300;--ch-err:#d14343;color-scheme:light}
#ch *{box-sizing:border-box;letter-spacing:normal;text-shadow:none}
#ch button,#ch a,#ch input,#ch textarea,#ch select{font-family:inherit}
#ch .ch-progress{position:fixed;left:0;right:0;top:0;height:3px;z-index:10001;background:transparent;opacity:0;pointer-events:none;overflow:hidden;transition:opacity .12s ease}
#ch .ch-progress.on{opacity:1}
#ch .ch-progress:after{content:"";display:block;width:36%;height:100%;background:var(--ch-text);animation:ch-progress 1.05s ease-in-out infinite}
#ch .ch-shell{max-width:1500px;margin:0 auto;padding:22px;padding:calc(22px + env(safe-area-inset-top)) calc(22px + env(safe-area-inset-right)) calc(22px + env(safe-area-inset-bottom)) calc(22px + env(safe-area-inset-left));display:grid;grid-template-columns:232px minmax(0,1fr);gap:20px;grid-gap:20px;align-items:start}
#ch .ch-side{position:sticky;top:22px;height:calc(100vh - 44px);min-height:0;min-width:0;padding:18px;border-radius:var(--ch-radius);color:var(--ch-text);background:var(--ch-surface);border:1px solid var(--ch-line);box-shadow:none;display:flex;flex-direction:column;gap:16px;overflow-y:auto;scrollbar-width:none}
#ch .ch-side::-webkit-scrollbar{display:none}
#ch .ch-brand{display:flex;align-items:center;gap:11px;padding:1px 0 0;flex:none}
#ch .ch-logo{width:38px;height:38px;border-radius:8px;background:var(--ch-surface);border:1px solid var(--ch-line);display:grid;place-items:center;color:var(--ch-text);flex:none}
#ch .ch-logo svg{width:19px;height:19px}
#ch .ch-brand b{display:block;font-size:16px;font-weight:700;color:var(--ch-text);line-height:1.25}
#ch .ch-brand span{display:block;font-size:10.5px;color:var(--ch-muted);margin-top:2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:150px}
#ch .ch-side-status{padding:12px 13px;border-radius:8px;background:var(--ch-surface);border:1px solid var(--ch-line);flex:none}
#ch .ch-side-status .ch-side-k{font-size:10px;color:var(--ch-muted);font-weight:650;letter-spacing:.7px;text-transform:uppercase}
#ch .ch-side-state{display:flex;align-items:center;gap:8px;margin-top:5px;font-size:14px;font-weight:650;color:var(--ch-text)}
#ch .ch-side-addr{font-size:11.5px;color:var(--ch-muted);margin-top:4px;overflow-wrap:anywhere}
#ch .ch-dot{width:8px;height:8px;border-radius:50%;background:var(--ch-ok);flex:none;display:inline-block}
#ch .ch-dot.ok{background:var(--ch-ok)}
#ch .ch-dot.warn,#ch .ch-dot.off{background:var(--ch-warn)}
#ch .ch-dot.err{background:var(--ch-err)}
#ch .ch-nav{display:flex;flex-direction:column;gap:4px;flex:none}
#ch .ch-nav button{display:flex;align-items:center;justify-content:flex-start;gap:10px;width:100%;min-height:40px;padding:9px 10px;border:1px solid transparent;border-radius:8px;background:transparent;color:var(--ch-text-2);text-align:left;font-size:14px;font-weight:560;line-height:1.3;cursor:pointer;box-shadow:none;white-space:nowrap;transition:background .12s ease,color .12s ease,border-color .12s ease,transform .08s ease}
#ch .ch-nav button svg{width:17px;height:17px;flex:none}
#ch .ch-nav button:hover{background:var(--ch-surface-3);color:var(--ch-text);border-color:var(--ch-line-soft);filter:none}
#ch .ch-nav button:active{transform:scale(.985)}
#ch .ch-nav button.on{background:var(--ch-text);color:#ffffff;border-color:var(--ch-line)}
#ch .ch-nav button.on svg{color:#ffffff}
#ch .ch-nav .ch-badge{margin-left:auto;font-size:10px;color:var(--ch-muted);border:1px solid var(--ch-line-soft);background:transparent;padding:1px 6px;border-radius:999px;font-weight:550}
#ch .ch-nav button.on .ch-badge{color:#ffffff;border-color:#666666;background:transparent}
#ch .ch-side-foot{margin-top:auto;padding-top:14px;border-top:1px solid var(--ch-line-soft);display:flex;flex-direction:column;gap:10px;flex:none}
#ch .ch-side-links{display:flex;gap:6px}
#ch .ch-side-links a{flex:1;display:inline-flex;align-items:center;justify-content:center;gap:4px;min-width:0;min-height:34px;padding:7px 4px;border-radius:8px;background:var(--ch-surface);border:1px solid var(--ch-line);color:var(--ch-text);text-decoration:none;font-size:11.5px;font-weight:550;white-space:nowrap}
#ch .ch-side-links a:first-child{flex:1.2}
#ch .ch-side-links a:last-child{flex:.8}
#ch .ch-side-links a:hover{background:var(--ch-text);color:#ffffff;text-decoration:none}
#ch .ch-side-links svg{width:13px;height:13px;flex:none}
#ch .ch-main{min-width:0;display:flex;flex-direction:column;gap:16px;padding-bottom:28px;padding-bottom:calc(28px + env(safe-area-inset-bottom))}
#ch .ch-topbar{display:flex;align-items:flex-end;justify-content:space-between;gap:16px;padding:2px 2px 0}
#ch .ch-title h1{font-size:24px;line-height:1.25;font-weight:700;margin:0;color:var(--ch-text);letter-spacing:-.3px}
#ch .ch-title p{font-size:13px;color:var(--ch-muted);margin:5px 0 0}
#ch .ch-top-actions{display:flex;align-items:center;gap:8px;flex:none}
#ch .ch-status-pill{display:inline-flex;align-items:center;gap:8px;min-height:36px;padding:7px 11px;border-radius:999px;background:var(--ch-surface);border:1px solid var(--ch-line);color:var(--ch-text);font-size:12px;font-weight:600;white-space:nowrap}
#ch .ch-hero{position:relative;display:grid;grid-template-columns:minmax(0,1.15fr) minmax(320px,.85fr);gap:20px;grid-gap:20px;padding:20px 22px;border-radius:var(--ch-radius);color:var(--ch-text);background:var(--ch-surface);border:1px solid var(--ch-line);box-shadow:none}
#ch .ch-hero[hidden]{display:none}
#ch .ch-hero-left{display:flex;flex-direction:column;justify-content:center;min-width:0}
#ch .ch-eyebrow{display:inline-flex;align-items:center;gap:7px;font-size:10px;font-weight:650;letter-spacing:1px;text-transform:uppercase;color:var(--ch-muted)}
#ch .ch-eyebrow svg{width:13px;height:13px}
#ch .ch-hero h2{font-size:25px;line-height:1.25;margin:8px 0 7px;font-weight:700;color:var(--ch-text);overflow-wrap:anywhere}
#ch .ch-hero-sub{font-size:12.5px;color:var(--ch-muted);display:flex;align-items:center;gap:8px;flex-wrap:wrap}
#ch .ch-hero-sub .ch-sep{width:3px;height:3px;border-radius:50%;background:#111111}
#ch .ch-metrics{display:grid;grid-template-columns:1fr 1fr;gap:8px;grid-gap:8px;align-content:center}
#ch .ch-metric{padding:10px 12px;border-radius:8px;background:var(--ch-surface);border:1px solid var(--ch-line-soft)}
#ch .ch-metric-label{display:flex;align-items:center;gap:6px;font-size:11px;color:var(--ch-muted)}
#ch .ch-metric-label svg{width:13px;height:13px;flex:none}
#ch .ch-metric b{display:block;font-size:16px;line-height:1.2;margin-top:5px;color:var(--ch-text);font-variant-numeric:tabular-nums;font-weight:650;overflow-wrap:anywhere}
#ch .ch-content{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;grid-gap:16px;align-items:start}
#ch .ch-content.ch-page-enter{animation:ch-page .16s ease}
#ch .ch-card{background:var(--ch-surface);border:1px solid var(--ch-line);border-radius:var(--ch-radius);padding:18px 20px;box-shadow:none;min-width:0}
#ch .ch-full{grid-column:1/-1}
#ch .ch-card-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;margin-bottom:7px}
#ch .ch-card h3{font-size:15px;line-height:1.35;font-weight:650;margin:0;padding:0;color:var(--ch-text);border:0;background:none}
#ch .ch-card-desc{font-size:12px;color:var(--ch-muted);margin:3px 0 0}
#ch .ch-rows{display:flex;flex-direction:column}
#ch .ch-row{display:flex;align-items:center;justify-content:space-between;gap:14px;padding:12px 0;border-bottom:1px solid var(--ch-line-soft)}
#ch .ch-row:first-child{padding-top:8px}
#ch .ch-row:last-child{border-bottom:0;padding-bottom:2px}
#ch .ch-row-main{min-width:0;flex:1}
#ch .ch-label{font-size:14px;font-weight:600;color:var(--ch-text);line-height:1.4;overflow-wrap:anywhere}
#ch .ch-sub{font-size:12px;color:var(--ch-muted);line-height:1.5;margin-top:3px;overflow-wrap:anywhere}
#ch .ch-chip{display:inline-flex;align-items:center;gap:6px;padding:3px 8px;border-radius:999px;background:var(--ch-surface);border:1px solid var(--ch-line);color:var(--ch-text);font-size:11.5px;font-weight:600;white-space:nowrap}
#ch .ch-chip.off{border-color:var(--ch-line-strong);color:var(--ch-muted)}
#ch .ch-chip .ch-dot{width:6px;height:6px}
#ch button,#ch a.ch-btn{display:inline-flex;align-items:center;justify-content:center;gap:7px;min-height:38px;padding:8px 13px;border-radius:8px;border:1px solid var(--ch-line);background:var(--ch-surface);color:var(--ch-text);font-size:13px;font-weight:600;line-height:1.25;cursor:pointer;text-decoration:none;white-space:nowrap;box-shadow:none;transition:background .12s ease,color .12s ease,border-color .12s ease,transform .08s ease,opacity .12s ease}
#ch button:hover,#ch a.ch-btn:hover{background:var(--ch-text);color:#ffffff;text-decoration:none;filter:none}
#ch button:active,#ch a.ch-btn:active{transform:scale(.98)}
#ch button.ch-pressed{transform:scale(.98)}
#ch button:disabled,#ch a.ch-btn:disabled{opacity:.42;cursor:not-allowed;pointer-events:none}
#ch button.ch-loading{pointer-events:none;cursor:wait;opacity:.72}
#ch button.ch-loading svg{display:none}
#ch button.ch-loading:before{content:"";display:inline-block;width:13px;height:13px;border:2px solid currentColor;border-right-color:transparent;border-radius:50%;animation:ch-spin .7s linear infinite;flex:none}
#ch select.ch-loading,#ch input.ch-loading{opacity:.55;cursor:wait;pointer-events:none}
#ch button:focus-visible,#ch a.ch-btn:focus-visible,#ch .ch-nav button:focus-visible,#ch .ch-details summary:focus-visible{outline:2px solid var(--ch-line);outline-offset:2px}
#ch .ch-primary{background:var(--ch-text);color:#ffffff;border-color:var(--ch-line)}
#ch .ch-primary:hover{background:#2b2b2b;color:#ffffff}
#ch .ch-secondary{background:var(--ch-surface);color:var(--ch-text);border-color:var(--ch-line)}
#ch .ch-secondary:hover{background:var(--ch-text);color:#ffffff}
#ch .ch-ghost{background:var(--ch-surface);color:var(--ch-text-2);border-color:var(--ch-line-strong)}
#ch .ch-ghost:hover{background:var(--ch-text);color:#ffffff;border-color:var(--ch-line)}
#ch .ch-danger{background:var(--ch-surface);color:var(--ch-text);border-color:var(--ch-line)}
#ch .ch-danger:hover{background:var(--ch-text);color:#ffffff}
#ch .ch-icon-btn{width:38px;min-height:38px;padding:0}
#ch button svg,#ch a.ch-btn svg{width:16px;height:16px;flex:none}
#ch .ch-note{font-size:12.5px;color:var(--ch-muted);line-height:1.6;margin:9px 0 0}
#ch .ch-links{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}
#ch .ch-row .ch-links{margin-top:0}
#ch .ch-empty{padding:16px 14px;border:1px dashed var(--ch-line-strong);border-radius:10px;background:var(--ch-surface-2);color:var(--ch-muted);font-size:12.5px;line-height:1.6}
#ch .ch-empty b{display:block;color:var(--ch-text);font-size:13.5px;font-weight:650;margin-bottom:3px}
#ch .ch-card>.ch-empty{margin-top:12px}
#ch .ch-mem-head{display:flex;align-items:baseline;justify-content:space-between;gap:12px;margin-top:8px}
#ch .ch-mem-val{font-size:15px;font-weight:700;color:var(--ch-text);font-variant-numeric:tabular-nums}
#ch .ch-bars{height:6px;background:#e8e8e8;border-radius:999px;overflow:hidden;margin:9px 0 14px}
#ch .ch-bars>div{height:100%;border-radius:inherit;background:var(--ch-text)}
#ch .ch-stat-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;grid-gap:8px;margin-top:8px}
#ch .ch-stat-grid.ch-stat-grid-4{grid-template-columns:repeat(auto-fit,minmax(130px,1fr))}
#ch .ch-stat{background:var(--ch-surface);border:1px solid var(--ch-line-soft);border-radius:8px;padding:11px 12px;min-width:0}
#ch .ch-stat span{display:block;font-size:11.5px;color:var(--ch-muted)}
#ch .ch-stat b{display:block;font-size:16px;margin-top:3px;color:var(--ch-text);font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
#ch .ch-field{display:flex;flex-direction:column;gap:6px;margin-top:10px;min-width:0}
#ch .ch-field>label{font-size:12px;font-weight:600;color:var(--ch-text-2);margin:0}
#ch .ch-span-2{grid-column:1/-1;min-width:0}
#ch input:not([type=checkbox]),#ch textarea,#ch select{display:block;width:100%;min-height:42px;padding:10px 12px;border-radius:8px;border:1px solid var(--ch-line-strong);background:var(--ch-surface);color:var(--ch-text);font-size:14px;line-height:1.4;margin:0;box-shadow:none;outline:none;max-width:100%;transition:border-color .12s ease,box-shadow .12s ease}
#ch textarea{resize:vertical;min-height:96px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12.5px}
#ch input:not([type=checkbox]):focus,#ch textarea:focus,#ch select:focus{border-color:var(--ch-line);box-shadow:0 0 0 2px rgba(0,0,0,.1);outline:0}
#ch select{appearance:none;-webkit-appearance:none;-moz-appearance:none;padding:10px 40px 10px 12px;font-size:14px;font-weight:500;line-height:1.4;color:var(--ch-text);cursor:pointer;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23111111' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E");background-repeat:no-repeat;background-position:right 14px center;background-size:11px 11px}
#ch select:hover{border-color:var(--ch-line)}
#ch select:disabled{opacity:.45;cursor:not-allowed;background-color:var(--ch-surface-3)}
#ch input:disabled,#ch textarea:disabled{opacity:.45;cursor:not-allowed;background:var(--ch-surface-3)}
#ch input[type=checkbox]{appearance:none;-webkit-appearance:none;width:40px;height:22px;margin:0;padding:0;border:1px solid #c2c2c2;border-radius:999px;background:#ececec;flex:none;cursor:pointer;position:relative;box-shadow:none;color:transparent;transition:background .18s ease,border-color .18s ease,box-shadow .18s ease,opacity .12s ease}
#ch input[type=checkbox]::before{display:none!important;content:none!important}
#ch input[type=checkbox]::after{display:block;content:"";position:absolute;left:2px;top:2px;width:16px;height:16px;border:0!important;border-radius:50%;background:#ffffff;background-image:none!important;-webkit-mask:none!important;mask:none!important;box-shadow:0 1px 2px rgba(0,0,0,.16);transition:transform .18s cubic-bezier(.3,.9,.3,1),background .18s ease}
#ch input[type=checkbox]:hover{box-shadow:0 0 0 3px rgba(17,17,17,.055);border-color:#9c9c9c}
#ch input[type=checkbox]:checked{background:#2f8f5e;border-color:#2f8f5e}
#ch input[type=checkbox]:checked:hover{background:#287a50;border-color:#287a50}
#ch input[type=checkbox]:checked::after{background:#ffffff;transform:translateX(18px)}
#ch input[type=checkbox]:focus-visible{outline:2px solid #555555;outline-offset:2px}
#ch input[type=checkbox]:disabled{opacity:.35;cursor:not-allowed;box-shadow:none}
#ch .ch-check{display:inline-flex;align-items:center;gap:10px;font-size:13px;font-weight:550;color:var(--ch-text);cursor:pointer;margin:0}
#ch .ch-check b{display:block;font-size:13.5px;font-weight:650;line-height:1.35;color:var(--ch-text)}
#ch .ch-check .ch-sub{margin-top:2px}
#ch .ch-toggle-ico{display:inline-flex;align-items:center;justify-content:center;flex:none;color:#3c3c3c}
#ch .ch-toggle-ico svg{width:18px;height:18px;display:block}
#ch .ch-toggle-row{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 14px;background:var(--ch-surface);border:1px solid var(--ch-line-soft);border-radius:10px;margin-top:8px;transition:border-color .14s ease}
#ch .ch-toggle-row:hover{border-color:var(--ch-line-strong)}
#ch .ch-toggle-row .ch-check{flex:1;min-width:0}
#ch .ch-form-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;grid-gap:12px;margin-top:4px}
#ch .ch-form-grid .ch-field{margin-top:8px}
#ch .ch-form-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:14px}
#ch .ch-details{margin-top:12px;border:1px solid var(--ch-line-soft);border-radius:8px;background:var(--ch-surface);padding:0 13px}
#ch .ch-details summary{list-style:none;cursor:pointer;display:flex;align-items:center;justify-content:space-between;margin:0 -13px;padding:12px 13px;border-radius:8px;font-size:13px;font-weight:600;color:var(--ch-text);transition:background .12s ease}
#ch .ch-details summary:hover{background:var(--ch-surface-2)}
#ch .ch-details summary:active{background:var(--ch-surface-3)}
#ch .ch-details summary::-webkit-details-marker{display:none}
#ch .ch-details summary:after{content:"";width:7px;height:7px;border-right:1.5px solid var(--ch-text);border-bottom:1.5px solid var(--ch-text);transform:rotate(45deg);transition:transform .15s ease;margin-right:2px;flex:none}
#ch .ch-details[open] summary:after{transform:rotate(-135deg)}
#ch .ch-details-body{padding:12px 0 13px;border-top:1px solid var(--ch-line-soft);margin:0 0;border-radius:0 0 8px 8px}
#ch .ch-mode-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;grid-gap:8px;margin-top:6px}
#ch button.ch-mode{display:flex;flex-direction:column;align-items:flex-start;justify-content:center;min-height:74px;padding:12px 13px;border-radius:8px;border:1px solid var(--ch-line-soft);background:var(--ch-surface);color:var(--ch-text);text-align:left;white-space:normal;box-shadow:none}
#ch button.ch-mode:hover{border-color:var(--ch-line);background:var(--ch-surface-2);color:var(--ch-text);filter:none}
#ch button.ch-mode.on{border-color:var(--ch-line);background:var(--ch-text);color:#ffffff}
#ch button.ch-mode.on:hover{background:#2b2b2b;color:#ffffff}
#ch button.ch-mode b{font-size:13.5px;font-weight:650;line-height:1.3}
#ch button.ch-mode span{font-size:11px;color:var(--ch-muted);margin-top:3px;font-weight:400;line-height:1.4}
#ch button.ch-mode.on span{color:#c7c7c7}
#ch .ch-day-grid{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:6px;grid-gap:6px}
#ch button.ch-day-btn{position:relative;min-height:34px;padding:6px 9px 6px 3px;border-radius:8px;border-color:var(--ch-line-soft);background:var(--ch-surface);color:var(--ch-muted);font-size:12px;font-weight:600;opacity:.5}
#ch button.ch-day-btn:hover{background:var(--ch-surface);color:var(--ch-text-2);border-color:var(--ch-line-strong);opacity:.9}
#ch button.ch-day-btn.on{background:var(--ch-surface);color:var(--ch-text-2);border-color:var(--ch-line-soft);opacity:1}
#ch button.ch-day-btn.on:hover{background:var(--ch-surface-3);color:var(--ch-text);border-color:var(--ch-line-strong)}
#ch button.ch-day-btn.on:after{content:"";position:absolute;top:7px;right:5px;width:4px;height:8px;border-right:1.5px solid var(--ch-text-2);border-bottom:1.5px solid var(--ch-text-2);transform:rotate(45deg)}
#ch button.ch-day-btn:disabled{opacity:.32}
@media(max-width:380px){#ch button.ch-day-btn{padding:6px 8px 6px 2px;font-size:11px}#ch button.ch-day-btn.on:after{top:8px;right:3px;width:3.5px;height:7px}}
#ch .ch-search{position:relative;margin:10px 0 12px}
#ch .ch-search>svg{position:absolute;left:12px;top:50%;transform:translateY(-50%);width:16px;height:16px;color:var(--ch-muted);pointer-events:none;z-index:1}
#ch .ch-search input{padding-left:36px!important}
#ch .ch-auto-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;grid-gap:8px;margin:8px 0 12px}
#ch .ch-auto-card{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:11px 12px;border:1px solid var(--ch-line-soft);border-radius:8px;background:var(--ch-surface);min-width:0}
#ch .ch-auto-card.on{border-color:var(--ch-line)}
#ch .ch-stable-list{display:flex;flex-direction:column;gap:8px;margin:8px 0 12px}
#ch .ch-stable-row .ch-auto-info{flex:1;min-width:220px}
#ch .ch-stable-row .ch-auto-controls{flex-wrap:wrap;justify-content:flex-end}
#ch .ch-stable-row .ch-check{gap:8px;padding:6px;margin:-6px}
#ch .ch-stable-row .ch-check b{font-size:12.5px;font-weight:600;color:var(--ch-text-2);white-space:nowrap}
#ch .ch-stable-row.on .ch-check b{color:var(--ch-text)}
#ch .ch-auto-info{display:flex;align-items:center;gap:9px;min-width:0}
#ch .ch-auto-info b{display:block;font-size:13px;font-weight:650;color:var(--ch-text);line-height:1.3}
#ch .ch-auto-info .ch-sub{margin-top:2px}
#ch .ch-auto-controls{display:flex;align-items:center;gap:6px;flex:none}
#ch .ch-auto-controls select{width:auto;min-height:34px;padding:6px 30px 6px 10px;font-size:12px;font-weight:500;max-width:150px;background-position:right 9px center;background-size:10px 10px}
#ch .ch-node-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;grid-gap:8px;max-height:520px;overflow:auto;padding-right:2px}
#ch button.ch-node{display:flex;align-items:center;justify-content:space-between;gap:10px;width:100%;min-height:44px;padding:9px 11px;border-radius:8px;border:1px solid var(--ch-line-soft);background:var(--ch-surface);color:var(--ch-text);text-align:left;white-space:normal;box-shadow:none}
#ch button.ch-node:hover{border-color:var(--ch-line);background:var(--ch-surface-2);color:var(--ch-text);filter:none}
#ch button.ch-node.on{background:var(--ch-surface);border-color:#2f8f5e;box-shadow:inset 0 0 0 1px #2f8f5e;color:var(--ch-text)}
#ch button.ch-node.on:hover{background:var(--ch-surface);border-color:#2f8f5e;box-shadow:inset 0 0 0 1px #2f8f5e;color:var(--ch-text)}
#ch .ch-node-name{display:flex;align-items:center;gap:8px;min-width:0;font-size:12.5px;font-weight:600;overflow-wrap:anywhere}
#ch .ch-node-name>span:last-child,#ch .ch-sub{filter:grayscale(1)}
#ch .ch-node-dot{width:7px;height:7px}
#ch .ch-node-meta{font-size:11px;color:var(--ch-muted);white-space:nowrap;font-variant-numeric:tabular-nums;flex:none}
#ch button.ch-node.on .ch-node-meta{color:#2f8f5e}
#ch .ch-rule-form{display:grid;grid-template-columns:160px minmax(0,1fr) 140px auto;gap:10px;grid-gap:10px;align-items:end;margin-top:10px}
#ch .ch-rule-form .ch-field{margin-top:0}
#ch .ch-rule-form>button{min-height:42px}
#ch .ch-custom-list{display:flex;flex-direction:column;gap:8px;margin-top:14px}
#ch .ch-custom-rule{display:flex;align-items:center;gap:12px;padding:10px 12px;border:1px solid var(--ch-line-soft);border-radius:8px;background:var(--ch-surface);min-width:0}
#ch .ch-rule-index{width:22px;flex:none;font-size:11px;color:var(--ch-muted);font-variant-numeric:tabular-nums}
#ch .ch-rule-main{min-width:0;flex:1}
#ch .ch-rule-actions{display:flex;gap:5px;flex:none}
#ch .ch-mini{min-height:30px;padding:5px 8px;font-size:11.5px;border-radius:6px}
#ch .ch-usage{display:flex;align-items:center;gap:12px;margin:10px 0 12px}
#ch .ch-usage .ch-bars{flex:1;margin:0}
#ch .ch-usage b{font-size:12px;color:var(--ch-text-2);white-space:nowrap;font-variant-numeric:tabular-nums}
#ch .ch-scan-list{display:flex;flex-direction:column;margin-top:10px}
#ch .ch-scan-item{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:11px 0;border-bottom:1px solid var(--ch-line-soft)}
#ch .ch-scan-item:last-child{border-bottom:0}
#ch .ch-picked{margin-top:12px;padding:14px;border-radius:8px;background:var(--ch-surface);border:1px solid var(--ch-line)}
#ch .ch-picked[hidden]{display:none}
#ch .ch-picked-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}
#ch .ch-picked-head b{display:block;font-size:14px;font-weight:650;color:var(--ch-text)}
#ch .ch-rule-grid{display:grid;grid-template-columns:1fr;gap:8px;grid-gap:8px;margin-top:8px}
#ch .ch-rule{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:11px 12px;border-radius:8px;background:var(--ch-surface);border:1px solid var(--ch-line-soft)}
#ch .ch-rule-right{display:flex;align-items:baseline;gap:4px;flex:none}
#ch .ch-rule-right b{font-size:16px;color:var(--ch-text);font-variant-numeric:tabular-nums}
#ch .ch-rule-right span{font-size:11px;color:var(--ch-muted)}
#ch .ch-device{display:flex;align-items:center;gap:12px;padding:13px 0;border-bottom:1px solid var(--ch-line-soft);flex-wrap:wrap}
#ch .ch-device:last-of-type{border-bottom:0;padding-bottom:4px}
#ch .ch-device-ico{width:36px;height:36px;border-radius:9px;background:var(--ch-surface-2);border:1px solid var(--ch-line-soft);display:grid;place-items:center;color:var(--ch-text);flex:none}
#ch .ch-device-ico svg{width:17px;height:17px}
#ch .ch-device-info{min-width:0;flex:0 0 190px}
#ch .ch-device-meta{display:block;margin-top:2px;font-size:12px;color:var(--ch-muted);line-height:1.5;white-space:nowrap}
#ch .ch-traffic-grid{display:flex;align-items:stretch;gap:5px;min-width:0}
#ch .ch-traffic-box{display:grid;grid-template-columns:auto auto;grid-template-areas:"title up" "title down";column-gap:7px;grid-column-gap:7px;align-items:center;min-width:0;padding:4px 8px;border:1px solid var(--ch-line-soft);border-radius:6px;background:var(--ch-surface);color:var(--ch-text-2);font-size:11px;line-height:1.3;font-variant-numeric:tabular-nums;white-space:nowrap}
#ch .ch-traffic-box b{grid-area:title;margin:0;color:var(--ch-text);font-size:11px;font-weight:650}
#ch .ch-traffic-line{display:block;min-width:0;overflow:hidden;text-overflow:ellipsis}
#ch .ch-traffic-down{grid-area:down}
#ch .ch-traffic-up{grid-area:up}
#ch .ch-device-name{display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-width:0}
#ch .ch-device-name .ch-chip{padding:1px 7px;font-size:10.5px;line-height:1.5;font-weight:600}
#ch .ch-device-name .ch-fix-trigger{min-height:24px;padding:2px 8px;border-radius:999px;border:1px solid var(--ch-line-soft);background:var(--ch-surface);color:var(--ch-text-2);font-size:11.5px;font-weight:600;line-height:1.25;gap:4px}
#ch .ch-device-name .ch-fix-trigger.ch-fix-fixed{background:var(--ch-surface-2);color:var(--ch-text-2);border-color:#cfcfcf}
#ch .ch-device-name .ch-fix-trigger:hover{background:var(--ch-surface-3);color:var(--ch-text);border-color:var(--ch-line-strong)}
#ch .ch-device-name .ch-fix-trigger[aria-expanded="true"]{background:var(--ch-surface-3);color:var(--ch-text);border-color:var(--ch-line-strong)}
#ch .ch-toast{position:fixed;right:24px;bottom:24px;right:calc(24px + env(safe-area-inset-right));bottom:calc(24px + env(safe-area-inset-bottom));z-index:10000;max-width:460px;min-width:220px;padding:12px 16px;border-radius:8px;background:var(--ch-text);color:#ffffff;border:1px solid var(--ch-text);box-shadow:0 8px 24px rgba(0,0,0,.16);font-size:13px;font-weight:550;line-height:1.45;cursor:pointer;animation:ch-in .16s ease}
#ch .ch-toast:before{content:"";display:inline-block;width:8px;height:8px;border-radius:50%;background:var(--ch-ok);margin-right:9px;vertical-align:1px}
#ch .ch-toast:after{content:"×";float:right;margin-left:14px;color:#a8a8a8;font-size:16px;line-height:1.1}
#ch .ch-toast[hidden]{display:none}
#ch .ch-toast.ch-busy:before{width:12px;height:12px;border:2px solid #ffffff;border-right-color:transparent;background:transparent;border-radius:50%;animation:ch-spin .7s linear infinite;vertical-align:-1px}
#ch .ch-toast.ch-warn:before{background:var(--ch-warn)}
#ch .ch-toast.ch-err:before{background:var(--ch-err)}
#ch .ch-diag-summary{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 12px;border:1px solid var(--ch-line-soft);border-radius:8px;margin-top:10px;background:var(--ch-surface)}
#ch .ch-diag-summary .ch-sub{display:block;margin-top:2px}
#ch .ch-diag-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:8px;grid-gap:8px;margin-top:10px}
#ch .ch-diag-item{display:flex;align-items:flex-start;gap:9px;padding:10px 12px;border:1px solid var(--ch-line-soft);border-radius:8px;background:var(--ch-surface);min-width:0}
#ch .ch-diag-item .ch-dot{margin-top:5px}
#ch .ch-diag-item b{display:block;font-size:12.5px;font-weight:650;color:var(--ch-text);line-height:1.35}
#ch .ch-diag-item .ch-sub{margin-top:2px;font-size:11.5px}
#ch .ch-pause-banner{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:11px 12px;border:1px solid var(--ch-line);border-radius:8px;margin-top:10px;background:var(--ch-surface)}
#ch .ch-pause-banner b{display:block;font-size:13px;font-weight:650;color:var(--ch-text)}
#ch .ch-device-toggles{display:flex;align-items:center;justify-content:flex-end;gap:16px;flex-wrap:wrap;flex:none;margin-left:auto}
#ch .ch-device-toggles .ch-toggle-row{margin:0;padding:0;gap:0;background:transparent;border:0;border-radius:0}
#ch .ch-device-toggles .ch-check{flex:none;flex-direction:row;gap:8px;padding:6px 0;margin:-6px 0}
#ch .ch-device-toggles .ch-check b{font-size:12.5px;font-weight:600;color:var(--ch-text-2);white-space:nowrap}
#ch .ch-device-toggles .ch-toggle-row.on .ch-check b,#ch .ch-device-toggles .ch-check:hover b{color:var(--ch-text)}
#ch .ch-device-toggles .ch-toggle-row:not(.on) .ch-check .ch-toggle-ico{color:#a8a8a8}
#ch .ch-device-toggles .ch-toggle-row.on .ch-check .ch-toggle-ico{color:#3c3c3c}
#ch .ch-device-toggles .ch-check:hover .ch-toggle-ico,#ch .ch-device-toggles .ch-toggle-row.on .ch-check:hover .ch-toggle-ico,#ch .ch-device-toggles .ch-toggle-row:not(.on) .ch-check:hover .ch-toggle-ico{color:#222222}
#ch .ch-device-toggles .ch-check:hover input[type=checkbox]:not(:checked){border-color:#9c9c9c;box-shadow:0 0 0 3px rgba(17,17,17,.055)}
#ch .ch-device-toggles .ch-check:hover input[type=checkbox]:checked{background:#287a50;border-color:#287a50;box-shadow:0 0 0 3px rgba(17,17,17,.055)}
#ch .ch-device-toggles .ch-sub{display:none}
#ch .ch-device-toggles .ch-mini{min-height:30px;padding:5px 11px;font-size:12px;border-radius:999px}
#ch .ch-switch-group{display:flex;align-items:center;gap:16px}
#ch .ch-fix-editor{display:flex;align-items:center;justify-content:space-between;gap:12px;flex:0 0 calc(100% - 48px);width:calc(100% - 48px);min-width:0;margin-left:48px;padding:10px 12px;border:1px solid var(--ch-line-soft);border-radius:10px;background:var(--ch-surface-2)}
#ch .ch-fix-edit{display:flex;align-items:center;gap:6px;min-width:0;flex-wrap:wrap}
#ch .ch-fix-label{font-size:12px;color:var(--ch-muted);margin-right:2px}
#ch .ch-ip-prefix{font-size:12px;color:var(--ch-text-2);font-variant-numeric:tabular-nums;white-space:nowrap}
#ch .ch-fix-edit input.ch-ip-tail{display:block;width:54px;min-height:34px;height:34px;padding:4px 5px;border:1px solid var(--ch-line-strong);border-radius:8px;background:var(--ch-surface);color:var(--ch-text);font-size:13px;font-weight:600;line-height:1.2;text-align:center;font-variant-numeric:tabular-nums;margin:0}
#ch .ch-fix-edit input.ch-ip-tail:focus{border-color:var(--ch-line);box-shadow:0 0 0 2px rgba(0,0,0,.1)}
#ch .ch-fix-editor-actions{display:flex;align-items:center;justify-content:flex-end;gap:6px;flex:none;flex-wrap:wrap}
#ch .ch-fix-editor .ch-fix-remove{min-height:30px;padding:5px 8px;border:1px solid transparent;border-radius:6px;background:transparent;color:var(--ch-muted);font-size:12px;font-weight:550}
#ch .ch-fix-editor .ch-fix-remove:hover{background:transparent;color:var(--ch-text);border-color:var(--ch-line-soft)}
#ch .ch-guard-banner{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:14px;grid-gap:14px;align-items:center;padding:14px 16px;border:1px solid var(--ch-line);border-radius:var(--ch-radius);background:var(--ch-surface);box-shadow:none}
#ch .ch-guard-banner[hidden]{display:none!important}
#ch .ch-guard-main{min-width:0}
#ch .ch-guard-heading{display:grid;grid-template-columns:auto minmax(0,1fr);gap:9px;grid-gap:9px;align-items:center}
#ch .ch-guard-heading .ch-dot{margin-top:0}
#ch .ch-guard-heading b{display:block;font-size:14px;font-weight:650;line-height:1.45;color:var(--ch-text);overflow-wrap:anywhere}
#ch .ch-guard-actions{display:grid;grid-template-columns:auto auto;gap:8px;grid-gap:8px;align-items:center}
#ch .ch-event-list{margin-top:8px;border-top:1px solid var(--ch-line-soft)}
#ch .ch-event-row{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:10px;grid-gap:10px;align-items:start;padding:11px 0;border-bottom:1px solid var(--ch-line-soft)}
#ch .ch-event-row:last-child{border-bottom:0;padding-bottom:2px}
#ch .ch-event-row>.ch-dot{margin-top:5px}
#ch .ch-event-main{min-width:0}
#ch .ch-event-main b{display:block;font-size:13px;font-weight:600;line-height:1.45;color:var(--ch-text);overflow-wrap:anywhere}
#ch .ch-event-main .ch-sub{margin-top:2px}
#ch .ch-event-time{padding-top:1px;font-size:11.5px;line-height:1.4;color:var(--ch-muted);white-space:nowrap;font-variant-numeric:tabular-nums}
#ch .ch-section-title{margin:0 0 6px;font-size:12.5px;font-weight:650;line-height:1.35;color:var(--ch-text-2)}
#ch .ch-diag-block{margin-top:14px}
#ch .ch-heal-box{margin-top:16px;padding-top:14px;border-top:1px solid var(--ch-line-soft)}
#ch .ch-snapshot-section{margin-top:16px;padding-top:14px;border-top:1px solid var(--ch-line-soft)}
#ch .ch-snapshot-head{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10px;grid-gap:10px;align-items:start;margin-bottom:8px}
#ch .ch-snapshot-head .ch-section-title{margin-bottom:3px}
#ch .ch-snapshot-list{margin-top:4px;border-top:1px solid var(--ch-line-soft)}
#ch .ch-snapshot-row{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10px;grid-gap:10px;align-items:center;padding:11px 0;border-bottom:1px solid var(--ch-line-soft)}
#ch .ch-snapshot-row:last-child{border-bottom:0;padding-bottom:2px}
#ch .ch-snapshot-main{min-width:0}
#ch .ch-snapshot-main b{display:block;font-size:13px;font-weight:600;line-height:1.4;color:var(--ch-text);overflow-wrap:anywhere}
#ch .ch-snapshot-main .ch-sub{margin-top:2px}
#ch .ch-snapshot-actions{display:grid;grid-template-columns:auto auto;gap:6px;grid-gap:6px;align-items:center}
#ch .ch-notify-numbers{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;grid-gap:12px;margin-top:2px}
#ch .ch-save-dock{display:none}
#ch .ch-save-dock[hidden]{display:none!important}
#ch .ch-save-dock-label{font-size:12.5px;font-weight:600;line-height:1.4;color:var(--ch-text);align-self:center;overflow-wrap:anywhere}
@keyframes ch-in{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
@keyframes ch-page{from{opacity:.45;transform:translateY(3px)}to{opacity:1;transform:none}}
@keyframes ch-spin{to{transform:rotate(360deg)}}
@keyframes ch-progress{0%{transform:translateX(-110%)}100%{transform:translateX(300%)}}
@media(max-width:1020px){#ch .ch-hero{grid-template-columns:1fr}#ch .ch-metrics{grid-template-columns:repeat(4,minmax(0,1fr))}}
@media(max-width:880px){
#ch .ch-shell{grid-template-columns:1fr;padding:14px;padding:calc(14px + env(safe-area-inset-top)) calc(14px + env(safe-area-inset-right)) calc(14px + env(safe-area-inset-bottom)) calc(14px + env(safe-area-inset-left));gap:14px;grid-gap:14px}
#ch .ch-side{position:relative;top:auto;height:auto;min-height:0;padding:14px;border-radius:10px;gap:11px;overflow:visible}
#ch .ch-side-status,#ch .ch-side-foot{display:none}
#ch .ch-nav{flex-direction:row;overflow:visible;gap:4px;padding-bottom:0}
#ch .ch-nav button{flex:1 1 0;width:auto;min-width:0;padding:9px 6px;border-radius:7px;justify-content:center;gap:0;font-size:13px}
#ch .ch-nav button svg{display:none}
#ch .ch-nav .ch-badge{display:none}
#ch .ch-content{grid-template-columns:1fr}
#ch .ch-auto-grid{grid-template-columns:1fr}
#ch .ch-node-grid{grid-template-columns:1fr}
#ch .ch-rule-form{grid-template-columns:1fr 1fr}
#ch .ch-rule-form>button{grid-column:1/-1}
}
@media(max-width:600px){
#ch .ch-nav{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));grid-gap:4px}
#ch .ch-shell{padding:10px;padding:calc(10px + env(safe-area-inset-top)) calc(10px + env(safe-area-inset-right)) calc(10px + env(safe-area-inset-bottom)) calc(10px + env(safe-area-inset-left));gap:12px;grid-gap:12px}
#ch .ch-topbar{align-items:flex-start;flex-direction:column;gap:10px}
#ch .ch-top-actions{width:100%;justify-content:space-between}
#ch .ch-hero{padding:17px}
#ch .ch-hero h2{font-size:21px}
#ch .ch-metrics{grid-template-columns:repeat(2,minmax(0,1fr))}
#ch .ch-card{padding:16px;border-radius:10px}
#ch .ch-mode-grid{grid-template-columns:1fr}
#ch .ch-form-grid{grid-template-columns:1fr}
#ch .ch-auto-card{flex-wrap:wrap}
#ch .ch-auto-controls{width:calc(100% - 17px);margin-left:17px}
#ch .ch-auto-controls select{flex:1;max-width:none}
#ch .ch-stat-grid.ch-stat-grid-4{grid-template-columns:repeat(2,minmax(0,1fr))}
#ch .ch-diag-grid{grid-template-columns:1fr}
#ch .ch-device{flex-wrap:wrap}
#ch .ch-device-info{flex:1 1 220px}
#ch .ch-traffic-grid{flex:0 0 calc(100% - 48px);width:calc(100% - 48px);margin-left:48px}
#ch .ch-device-toggles{width:calc(100% - 48px);flex-basis:calc(100% - 48px);justify-content:flex-start;margin-left:48px}
#ch .ch-fix-editor{flex-direction:column;align-items:stretch;gap:9px}
#ch .ch-fix-editor-actions{justify-content:flex-start}
#ch .ch-fix-editor .ch-fix-remove{margin-left:auto}
#ch .ch-rule-form{grid-template-columns:1fr}
#ch .ch-custom-rule{display:grid;grid-template-columns:auto minmax(0,1fr) auto;grid-template-areas:"idx main main" "idx chip actions";column-gap:10px;row-gap:9px;grid-column-gap:10px;grid-row-gap:9px;align-items:start;padding:12px}
#ch .ch-rule-index{grid-area:idx;width:auto;padding-top:1px}
#ch .ch-rule-main{grid-area:main}
#ch .ch-rule-main .ch-label{font-size:13px;line-height:1.45}
#ch .ch-custom-rule>.ch-chip{grid-area:chip;justify-self:start;align-self:center}
#ch .ch-rule-actions{grid-area:actions;justify-self:end;align-self:center;margin-left:0;gap:6px}
#ch .ch-toast{left:12px;right:12px;bottom:12px;left:calc(12px + env(safe-area-inset-left));right:calc(12px + env(safe-area-inset-right));bottom:calc(12px + env(safe-area-inset-bottom));max-width:none;min-width:0}
#ch .ch-guard-banner{grid-template-columns:1fr;padding:13px}
#ch .ch-guard-actions{grid-template-columns:1fr 1fr;width:100%}
#ch .ch-guard-actions button{width:100%}
#ch .ch-event-row{grid-template-columns:auto minmax(0,1fr);grid-gap:8px}
#ch .ch-event-time{grid-column:2;padding-top:0}
#ch .ch-snapshot-head{grid-template-columns:1fr}
#ch .ch-snapshot-head>button{justify-self:start}
#ch .ch-snapshot-row{grid-template-columns:1fr}
#ch .ch-snapshot-actions{justify-self:start}
#ch .ch-notify-numbers{grid-template-columns:1fr}
#ch input:not([type=checkbox]),#ch select,#ch textarea{font-size:16px}
#ch .ch-save-dock{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10px;grid-gap:10px;align-items:center;position:fixed;left:0;right:0;bottom:0;z-index:9999;padding:10px 12px;padding:10px calc(12px + env(safe-area-inset-right)) calc(10px + env(safe-area-inset-bottom)) calc(12px + env(safe-area-inset-left));background:var(--ch-surface);border-top:1px solid var(--ch-line);box-shadow:0 -6px 18px rgba(0,0,0,.08)}
#ch .ch-save-dock[hidden]{display:none!important}
#ch .ch-save-dock button{min-height:42px}
#ch.ch-has-dock .ch-main{padding-bottom:calc(92px + env(safe-area-inset-bottom))}
#ch.ch-has-dock .ch-toast{bottom:calc(78px + env(safe-area-inset-bottom))}
#ch .ch-row{align-items:flex-start}
}
#ch.ch-no-flex-gap .ch-side>.ch-side-status,#ch.ch-no-flex-gap .ch-side>.ch-nav{margin-top:16px}
#ch.ch-no-flex-gap .ch-brand>*+*{margin-left:11px}
#ch.ch-no-flex-gap .ch-side-state>*+*{margin-left:8px}
#ch.ch-no-flex-gap .ch-side-links>a+a{margin-left:6px}
#ch.ch-no-flex-gap .ch-side-links a>svg{margin-right:4px}
#ch.ch-no-flex-gap .ch-nav button+button{margin-top:4px}
#ch.ch-no-flex-gap .ch-nav button>svg{margin-right:10px}
#ch.ch-no-flex-gap .ch-main>*+*{margin-top:16px}
#ch.ch-no-flex-gap .ch-topbar>*+*{margin-left:16px}
#ch.ch-no-flex-gap .ch-top-actions>*+*{margin-left:8px}
#ch.ch-no-flex-gap .ch-status-pill>*+*{margin-left:8px}
#ch.ch-no-flex-gap .ch-eyebrow>svg{margin-right:7px}
#ch.ch-no-flex-gap .ch-hero-sub>*+*{margin-left:8px}
#ch.ch-no-flex-gap .ch-metric-label>*+*{margin-left:6px}
#ch.ch-no-flex-gap .ch-card-head>*+*{margin-left:12px}
#ch.ch-no-flex-gap .ch-row>*+*{margin-left:14px}
#ch.ch-no-flex-gap .ch-chip>*+*{margin-left:6px}
#ch.ch-no-flex-gap button:not(.ch-icon-btn)>svg,#ch.ch-no-flex-gap a.ch-btn>svg{margin-right:7px}
#ch.ch-no-flex-gap button.ch-loading:not(.ch-icon-btn):before{margin-right:7px}
#ch.ch-no-flex-gap button.ch-mode>*+*{margin-top:10px}
#ch.ch-no-flex-gap .ch-links{margin-left:-4px;margin-right:-4px;margin-bottom:-8px}
#ch.ch-no-flex-gap .ch-links>*{margin:0 4px 8px}
#ch.ch-no-flex-gap .ch-row .ch-links{margin-left:0;margin-right:0;margin-bottom:0}
#ch.ch-no-flex-gap .ch-row .ch-links>*{margin:0}
#ch.ch-no-flex-gap .ch-row .ch-links>*+*{margin-left:8px}
#ch.ch-no-flex-gap .ch-mem-head>*+*{margin-left:12px}
#ch.ch-no-flex-gap .ch-field>*+*{margin-top:6px}
#ch.ch-no-flex-gap .ch-field>.ch-sub{margin-top:9px}
#ch.ch-no-flex-gap .ch-check>*+*{margin-left:10px}
#ch.ch-no-flex-gap .ch-toggle-row>*+*{margin-left:12px}
#ch.ch-no-flex-gap .ch-form-actions{margin-left:-4px;margin-right:-4px;margin-bottom:-8px}
#ch.ch-no-flex-gap .ch-form-actions>*{margin:0 4px 8px}
#ch.ch-no-flex-gap .ch-auto-card>*+*{margin-left:12px}
#ch.ch-no-flex-gap .ch-stable-list>*+*{margin-top:8px}
#ch.ch-no-flex-gap .ch-auto-info>*+*{margin-left:9px}
#ch.ch-no-flex-gap .ch-auto-controls>*+*{margin-left:6px}
#ch.ch-no-flex-gap button.ch-node>*+*{margin-left:10px}
#ch.ch-no-flex-gap .ch-node-name>*+*{margin-left:8px}
#ch.ch-no-flex-gap .ch-custom-list>*+*{margin-top:8px}
#ch.ch-no-flex-gap .ch-rule-actions>*+*{margin-left:5px}
#ch.ch-no-flex-gap .ch-usage>*+*{margin-left:12px}
#ch.ch-no-flex-gap .ch-scan-item>*+*{margin-left:12px}
#ch.ch-no-flex-gap .ch-picked-head>*+*{margin-left:12px}
#ch.ch-no-flex-gap .ch-rule>*+*{margin-left:12px}
#ch.ch-no-flex-gap .ch-rule-right>*+*{margin-left:4px}
#ch.ch-no-flex-gap .ch-device>.ch-device-ico,#ch.ch-no-flex-gap .ch-device>.ch-device-info{margin-right:12px}
#ch.ch-no-flex-gap .ch-device>.ch-traffic-grid{margin-right:12px}
#ch.ch-no-flex-gap .ch-device>.ch-fix-editor{margin-top:12px}
#ch.ch-no-flex-gap .ch-device-name>*+*{margin-left:8px}
#ch.ch-no-flex-gap .ch-traffic-grid>*+*{margin-left:5px}
#ch.ch-no-flex-gap .ch-diag-summary>*+*{margin-left:12px}
#ch.ch-no-flex-gap .ch-diag-item>*+*{margin-left:9px}
#ch.ch-no-flex-gap .ch-pause-banner{margin-left:-6px;margin-right:-6px;margin-bottom:-12px}
#ch.ch-no-flex-gap .ch-pause-banner>*{margin:0 6px 12px}
#ch.ch-no-flex-gap .ch-device-toggles>*+*{margin-left:16px}
#ch.ch-no-flex-gap .ch-switch-group>*+*{margin-left:16px}
#ch.ch-no-flex-gap .ch-device-toggles .ch-check>*+*{margin-left:8px}
#ch.ch-no-flex-gap .ch-fix-editor>*+*{margin-left:12px}
#ch.ch-no-flex-gap .ch-fix-edit>*+*{margin-left:6px}
#ch.ch-no-flex-gap .ch-fix-editor-actions>*+*{margin-left:6px}
@media(min-width:601px){#ch.ch-no-flex-gap .ch-custom-rule>*+*{margin-left:12px}}
@media(max-width:880px){
#ch.ch-no-flex-gap .ch-side>.ch-nav{margin-top:11px}
#ch.ch-no-flex-gap .ch-nav button+button{margin-top:0;margin-left:4px}
}
@media(max-width:600px){
#ch.ch-no-flex-gap .ch-topbar>*+*{margin-left:0;margin-top:10px}
#ch.ch-no-flex-gap .ch-nav button+button{margin-left:0;margin-top:0}
#ch.ch-no-flex-gap .ch-auto-card>.ch-auto-controls{margin-left:17px;margin-top:12px}
#ch.ch-no-flex-gap .ch-rule-actions>*+*{margin-left:6px}
#ch.ch-no-flex-gap .ch-device-toggles{margin-top:12px}
#ch.ch-no-flex-gap .ch-fix-editor>*+*{margin-left:0;margin-top:9px}
}
`;

const ICONS = {
 usb: ['M12 21V4M9 6l3-4 3 4M12 16l-6-4V9M12 14l6-4V7M17 5h2v2h-2z', 'M4.5 8a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0M10.5 20a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0'],
 home: ['M3 10.5 12 3l9 7.5', 'M5 9.5V21h14V9.5', 'M9 21v-7h6v7'],
 wifi: ['M5 12.55a11 11 0 0 1 14 0', 'M1.42 9a16 16 0 0 1 21.16 0', 'M8.53 16.11a6 6 0 0 1 6.95 0', 'M12 20h.01'],
 remote: ['M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71', 'M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71'],
 proxy: ['M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z', 'M9 12l2 2 4-4'],
 filter: ['M3 5h18', 'M6 12h12', 'M10 19h4'],
 rules: ['M4 6h6', 'M14 6h6', 'M10 4v4', 'M4 12h10', 'M18 12h2', 'M14 10v4', 'M4 18h4', 'M12 18h8', 'M8 16v4'],
 devices: ['M2 4h20v12H2z', 'M8 20h8', 'M12 16v4'],
 download: ['M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4', 'm7 10 5 5 5-5', 'M12 15V3'],
 external: ['M15 3h6v6', 'M10 14 21 3', 'M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6'],
 arrowDown: ['M12 3v12', 'm7 10 5 5 5-5', 'M5 21h14'],
 arrowUp: ['M12 21V9', 'm7 14 5-5 5 5', 'M5 3h14'],
 activity: ['M22 12h-4l-3 9L9 3l-3 9H2'],
 search: ['M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16Z', 'm21 21-4.3-4.3'],
 refresh: ['M21 12a9 9 0 1 1-2.64-6.36L21 8', 'M21 3v5h-5'],
 logout: ['M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4', 'm16 17 5-5-5-5', 'M21 12H9'],
 globe: ['M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Z', 'M2 12h20', 'M12 2a15.3 15.3 0 0 1 0 20a15.3 15.3 0 0 1 0-20Z'],
 rocket: ['M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z', 'm12 15-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z', 'M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0', 'M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5'],
 adblock: [
  'M2.8 15.6 6.1 5.8l3.3 9.8',
  'M4.25 12.2h3.7',
  'M11.7 5.8h2.2c3.1 0 4.7 1.8 4.7 4.9s-1.6 4.9-4.7 4.9h-2.2z',
  { d: 'M20.6 3.2 3.4 20.8', stroke: '#ffffff', strokeWidth: '4.2' },
  'M20.6 3.2 3.4 20.8'
 ]
};

const STABLE_DEFS = [
 { key: 'openai', label: 'OpenAI / Codex', desc: 'ChatGPT、Codex 与 OpenAI API' },
 { key: 'claude', label: 'Claude', desc: 'Claude 与 Anthropic API' },
 { key: 'google', label: 'Google', desc: 'Google 搜索、账号、Gmail、Drive 等' },
 { key: 'gemini', label: 'Gemini', desc: 'Gemini、AI Studio 与 Gemini API' }
];

const ico = (name) => {
 const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
 svg.setAttribute('viewBox', '0 0 24 24');
 svg.setAttribute('fill', 'none');
 svg.setAttribute('stroke', 'currentColor');
 svg.setAttribute('stroke-width', '1.8');
 svg.setAttribute('stroke-linecap', 'round');
 svg.setAttribute('stroke-linejoin', 'round');
 svg.setAttribute('aria-hidden', 'true');
 (ICONS[name] || ICONS.globe).forEach(item => {
  const d = typeof item === 'string' ? item : item.d;
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  p.setAttribute('d', d);
  if (typeof item === 'object') {
   if (item.stroke) p.setAttribute('stroke', item.stroke);
   if (item.strokeWidth) p.setAttribute('stroke-width', item.strokeWidth);
  }
  svg.appendChild(p);
 });
 return svg;
};

const addKids = (n, kids) => {
 for (const k of kids) {
  if (k === null || k === undefined || k === false || k === '') continue;
  if (Array.isArray(k)) addKids(n, k);
  else n.appendChild(k.nodeType ? k : document.createTextNode(String(k)));
 }
 return n;
};
const replaceKids = (node, ...kids) => {
 while (node.firstChild) node.removeChild(node.firstChild);
 addKids(node, kids);
 return node;
};
const flexGapSupported = (() => {
 const probe = document.createElement('div');
 probe.style.cssText = 'display:inline-flex;gap:1px;position:absolute;left:-9999px;top:-9999px;width:auto;visibility:hidden;pointer-events:none;margin:0;padding:0;border:0';
 const a = document.createElement('span'), b = document.createElement('span');
 a.style.cssText = b.style.cssText = 'display:block;width:1px;height:1px;flex:none;margin:0;padding:0;border:0';
 probe.appendChild(a);
 probe.appendChild(b);
 const host = document.body || document.documentElement;
 host.appendChild(probe);
 const supported = b.getBoundingClientRect().left - a.getBoundingClientRect().right > .5;
 host.removeChild(probe);
 return supported;
})();
const mk = (tag, cls, ...kids) => {
 const n = document.createElement(tag);
 if (cls) n.className = cls;
 return addKids(n, kids);
};
const el = (cls, ...kids) => mk('div', cls, ...kids);
const span = (cls, ...kids) => mk('span', cls, ...kids);
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const button = (label, fn, cls = '') => {
 const b = mk('button', cls);
 b.type = 'button';
 if (label !== null && label !== undefined) addKids(b, [label]);
 if (fn) b.addEventListener('click', e => {
  if (b.disabled) return;
  b.classList.add('ch-pressed');
  setTimeout(() => b.classList.remove('ch-pressed'), 180);
  const wasDisabled = b.disabled;
  let result;
  try { result = fn(e); } catch (err) { console.error(err); return; }
  if (result && typeof result.then === 'function') {
   b.classList.add('ch-loading');
   b.setAttribute('aria-busy', 'true');
   b.disabled = true;
   Promise.resolve(result).catch(err => console.error(err)).finally(() => {
    if (!b.isConnected) return;
    b.classList.remove('ch-loading');
    b.removeAttribute('aria-busy');
    b.disabled = wasDisabled;
   });
  }
 });
 return b;
};
const link = (label, path, cls = 'ch-btn ch-ghost', iconName = null) => {
 const a = mk('a', cls);
 a.href = L.url('admin', ...path.split('/'));
 if (iconName) a.appendChild(ico(iconName));
 if (label) a.appendChild(document.createTextNode(label));
 return a;
};
const input = (type, hint, value = '') => {
 const n = document.createElement('input');
 n.type = type;
 n.placeholder = hint;
 n.value = value || '';
 n.autocomplete = 'off';
 return n;
};
const select = (options) => {
 const n = document.createElement('select');
 options.forEach(([value, label]) => {
  const o = document.createElement('option');
  o.value = value;
  o.textContent = label;
  n.appendChild(o);
 });
 return n;
};
const textarea = (hint, value = '', rows = 4) => {
 const n = document.createElement('textarea');
 n.rows = rows;
 n.placeholder = hint;
 n.value = value || '';
 return n;
};
const toggle = (label, checked, sub = '') => {
 const box = document.createElement('input');
 box.type = 'checkbox';
 box.checked = !!checked;
 const text = el('', label && label.nodeType ? label : mk('b', '', label), sub ? span('ch-sub', sub) : null);
 const wrap = el('ch-toggle-row', mk('label', 'ch-check', box, text));
 const sync = () => wrap.classList.toggle('on', box.checked);
 box.addEventListener('change', sync);
 sync();
 return [wrap, box];
};
const field = (label, control, sub = '') => el('ch-field', label ? mk('label', '', label) : null, control, sub ? span('ch-sub', sub) : null);
const note = (text) => el('ch-note', text);
const empty = (title, sub = '') => el('ch-empty', mk('b', '', title), sub ? span('', sub) : null);
const cardHead = (title, desc, right = null) => el('ch-card-head', el('', mk('h3', '', title), desc ? el('ch-card-desc', desc) : null), right);
const card = (title, desc, ...kids) => el('ch-card', cardHead(title, desc), ...kids);
const wide = (title, desc, ...kids) => {
 const n = card(title, desc, ...kids);
 n.classList.add('ch-full');
 return n;
};
const wideWith = (title, desc, right, ...kids) => {
 const n = el('ch-card', cardHead(title, desc, right), ...kids);
 n.classList.add('ch-full');
 return n;
};
const dot = (state = 'ok') => span('ch-dot ' + state);
const status = (label, state = 'ok') => span('ch-chip', dot(state), span('', label));
const setChip = (chip, label, state = 'ok') => {
 replaceKids(chip, dot(state), span('', label));
 return chip;
};
const row = (label, sub, right = null) => {
 const r = typeof right === 'string' ? span('ch-chip', right) : right;
 return el('ch-row', el('ch-row-main', el('ch-label', label), sub ? el('ch-sub', sub) : null), r);
};
const pageMeta = [
 { title: '运行概览', sub: '查看运行状态、系统体检、运行事件与维护计划' },
 { title: '联网', sub: '管理 WAN、无线中继、USB 联网、网络诊断与路由器 Wi-Fi' },
 { title: '代理与节点', sub: '切换代理模式、选择节点并更新订阅' },
 { title: '规则', sub: '管理自定义分流、域名名单与匹配顺序' },
 { title: '广告过滤', sub: '控制国内、国外广告过滤与规则库' },
 { title: '局域网设备', sub: '管理设备固定 IP、代理直连与广告例外' },
 { title: '远程访问', sub: 'Tailscale 内网穿透、家里局域网访问与异常通知' },
 { title: '存储与备份', sub: '管理 USB 磁盘共享、自动备份、配置导出与快照' }
];
const navItems = [['首页', 'home'], ['联网', 'wifi'], ['代理', 'proxy'], ['规则', 'rules'], ['过滤', 'filter'], ['设备', 'devices'], ['远程', 'remote'], ['存储', 'usb']];
const sourceLabel = data => {
 const source = data.usb ? data.usb.source : data.wan ? 'wan' : data.relay ? 'office_tmp' : '';
 return ({ wan: '有线 WAN', usbwan: 'USB 联网', office_tmp: '无线中继 · ' + (data.ssid || 'Wi-Fi') })[source] || '等待上网连接';
};
const modes = { rule: '国内直连', all: '全局代理', direct: '全部直连' };
const modeDesc = { rule: '国内网站直连，境外走节点', all: '所有流量统一走节点', direct: '停用代理，保留广告过滤' };
const ruleKindLabels = { 'domain-suffix': '域名后缀', domain: '完整域名', keyword: '域名关键字', 'ip-cidr': 'IP 网段' };
const ruleActionLabels = { proxy: '走代理', direct: '直连', reject: '拦截' };
const normalizeRuleValue = (kind, raw) => {
 let s = String(raw || '').trim().toLowerCase();
 if (!s || s.length > 253 || /[\s,"'\\]/.test(s)) return '';
 if (kind === 'ip-cidr') {
  const m = s.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})(?:\/(\d{1,2}))?$/);
  if (!m) return '';
  const parts = m.slice(1, 5).map(Number);
  const prefix = m[5] === undefined ? 32 : Number(m[5]);
  if (parts.some(x => x > 255) || prefix < 1 || prefix > 32) return '';
  return parts.join('.') + '/' + prefix;
 }
 if (kind === 'keyword') return /^[a-z0-9._-]{1,64}$/.test(s) ? s : '';
 s = s.replace(/^\*\./, '').replace(/^\./, '');
 if (s.length < 3 || s.length > 253 || !/^[a-z0-9.-]+$/.test(s) || !s.includes('.') || s.includes('..') || /^[.-]|[.-]$/.test(s) || s.includes('.-') || s.includes('-.')) return '';
 return s;
};
const maskUrls = value => String(value || '').replace(/https?:\/\/[^\s]+/gi, '（地址已隐藏）');
const askConfirm = message => {
 if (typeof confirm === 'function') return confirm(message);
 if (typeof window !== 'undefined' && typeof window.confirm === 'function') return window.confirm(message);
 return true;
};
const homeHubAsset = name => {
 if (L && typeof L.resource === 'function') {
  try {
   const url = L.resource('homehub/' + name);
   if (url) return url;
  } catch (e) {}
 }
 return '/luci-static/resources/homehub/' + name;
};
const ensureHomeHubHead = () => {
 const head = document.head || document.querySelector('head');
 if (!head) return;
 const setAttr = (node, attrs) => {
  Object.keys(attrs || {}).forEach(key => node.setAttribute(key, attrs[key]));
  return node;
 };
 const ensureTag = (selector, marker, tag, attrs) => {
  let node = head.querySelector('[data-homehub-pwa="' + marker + '"]');
  if (!node) node = head.querySelector(selector);
  if (!node) {
   node = document.createElement(tag);
   node.setAttribute('data-homehub-pwa', marker);
   head.appendChild(node);
  }
  return setAttr(node, attrs);
 };

 let viewport = head.querySelector('meta[name="viewport"]');
 if (!viewport) {
  viewport = document.createElement('meta');
  viewport.name = 'viewport';
  viewport.content = 'width=device-width,initial-scale=1,viewport-fit=cover';
  head.appendChild(viewport);
 } else {
  const content = String(viewport.content || 'width=device-width,initial-scale=1');
  if (!/viewport-fit\s*=\s*cover/i.test(content)) {
   viewport.content = content.replace(/,\s*$/, '') + ',viewport-fit=cover';
  }
 }

 ensureTag('link[rel="manifest"]', 'manifest', 'link', {
  rel: 'manifest',
  href: homeHubAsset('manifest.json')
 });
 ensureTag('meta[name="theme-color"]', 'theme-color', 'meta', { name: 'theme-color', content: '#f5f5f5' });
 ensureTag('meta[name="apple-mobile-web-app-capable"]', 'apple-capable', 'meta', {
  name: 'apple-mobile-web-app-capable',
  content: 'yes'
 });
 ensureTag('meta[name="mobile-web-app-capable"]', 'mobile-capable', 'meta', {
  name: 'mobile-web-app-capable',
  content: 'yes'
 });
 ensureTag('meta[name="apple-mobile-web-app-status-bar-style"]', 'apple-status', 'meta', {
  name: 'apple-mobile-web-app-status-bar-style',
  content: 'default'
 });
 ensureTag('meta[name="apple-mobile-web-app-title"]', 'apple-title', 'meta', {
  name: 'apple-mobile-web-app-title',
  content: 'HomeHub'
 });
 ensureTag('link[rel="apple-touch-icon"]', 'apple-icon', 'link', {
  rel: 'apple-touch-icon',
  sizes: '180x180',
  href: homeHubAsset('icon-180.png')
 });
 ensureTag('link[rel="icon"][type="image/svg+xml"]', 'icon-svg', 'link', {
  rel: 'icon',
  type: 'image/svg+xml',
  href: homeHubAsset('icon.svg')
 });
};

return view.extend({
 handleSave: null,
 handleSaveApply: null,
 handleReset: null,
 load() { return statusCall(); },
 render(data) {
  ensureHomeHubHead();
  let d = data, page = 0, prev = Date.now(), busy = false, rate = ['0 B/s', '0 B/s'], lastJob = d.job, pauseRefresh = null;
  let resolvedGuardId = '', shownGuardId = '', guardDeadline = 0, guardTimer = null, lastHeartbeatId = '', lastHeartbeatAt = 0;
  let guardActionBusy = false, guardResolvedAt = 0, guardResolvedAction = '';
  let dockHandler = null, dockVisible = false;
  const root = mk('div', '');
  root.id = 'ch';
  if (!flexGapSupported) root.classList.add('ch-no-flex-gap');
  root.appendChild(mk('style', '', css));
  const progress = el('ch-progress');
  root.appendChild(progress);

  const fmtTemp = t => Number.isFinite(Number(t)) && t !== '' ? Number(t).toFixed(1) + '°C' : '—';
  const fmtMB = kb => (Number(kb || 0) / 1024).toFixed(1) + ' MB';
  const bytes = n => {
   n = Number(n) || 0;
   return n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : n >= 1024 ? Math.round(n / 1024) + ' KB' : Math.round(n) + ' B';
  };
  const fmtDate = s => {
   if (!s) return '等待更新';
   const t = new Date(s);
   return isNaN(t.getTime()) ? String(s) : t.toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
  };
  const fmtDateOnly = s => {
   if (!s) return '—';
   const t = new Date(Number(s) * 1000);
   return isNaN(t.getTime()) ? '—' : t.toLocaleDateString('zh-CN');
  };
  const fmtEpoch = s => {
   if (!s) return '—';
   const t = new Date(Number(s) * 1000);
   return isNaN(t.getTime()) ? '—' : t.toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
  };
  const numOr = (value, fallback) => value !== undefined && value !== null && value !== '' && Number.isFinite(Number(value)) ? Number(value) : fallback;
  const sysMeta = () => {
   const raw = d.system || {};
   const model = raw.model || 'OpenWrt 路由器';
   const release = raw.release || '';
   return { hostname: raw.hostname || '', model, release, brand: [raw.model, release].filter(Boolean).join(' · ') || 'OpenWrt' };
  };
  const lanMeta = () => {
   let ip = String((d.lan && d.lan.ip) || '192.168.88.1');
   if (!/^\d{1,3}(?:\.\d{1,3}){3}$/.test(ip)) ip = '192.168.88.1';
   const raw = d.lan || {};
   const prefix = raw.prefix || ip.replace(/\.\d+$/, '.');
   return {
    ip,
    prefix,
    subnet: raw.subnet || prefix + '0/24',
    poolStart: numOr(raw.poolStart, 100),
    poolEnd: numOr(raw.poolEnd, 249)
   };
  };
  const pickLabel = () => d.selected === 'Auto' ? '自动 · ' + (d.auto || '测速中') : d.selected === 'CountryAuto' ? '自动 · ' + (d.countryAuto || '国家') + (d.countryNow ? ' · ' + d.countryNow : '') : d.selected || '等待连接';
  const staticLabel = () => (d.static && d.static.label) || '专属固定出口';

  let toastTimer = null, activeControl = null, activeWasDisabled = false;
  const banner = el('ch-toast');
  banner.hidden = true;
  banner.setAttribute('role', 'status');
  banner.setAttribute('aria-live', 'polite');
  banner.title = '点击关闭';
  banner.addEventListener('click', () => show(''));
  const show = (x, kind = '') => {
   const text = x || '';
   if (toastTimer) { clearTimeout(toastTimer); toastTimer = null; }
   banner.textContent = text;
   banner.hidden = !text;
   const autoKind = !text ? '' : /失败|错误|未能|未完成|无法|中断|超时|不可用|无效|不支持|不可用/.test(text) ? 'err' : /请先|请输入|请选择|需要|稍候|正在|等待/.test(text) ? 'warn' : 'ok';
   const finalKind = kind || autoKind;
   banner.className = 'ch-toast' + (text && finalKind ? ' ch-' + finalKind : '');
   if (text && finalKind !== 'busy') toastTimer = setTimeout(() => show(''), finalKind === 'err' ? 6500 : 3600);
  };
  dockHandler = null;
  dockVisible = false;
  const saveDockLabel = span('ch-save-dock-label', '有未保存修改');
  const saveDockBtn = button('保存修改', () => dockHandler ? dockHandler() : false, 'ch-primary');
  saveDockBtn.setAttribute('aria-label', '保存当前页面的未保存修改');
  const saveDock = el('ch-save-dock', saveDockLabel, saveDockBtn);
  saveDock.hidden = true;
  const hideSaveDock = () => {
   dockHandler = null;
   dockVisible = false;
   saveDock.hidden = true;
   root.classList.remove('ch-has-dock');
  };
  const showSaveDock = (handler, label) => {
   if (typeof handler !== 'function') return;
   dockHandler = handler;
   dockVisible = true;
   saveDockLabel.textContent = label || '有未保存修改';
   saveDock.hidden = false;
   root.classList.add('ch-has-dock');
  };
  const setBusy = on => {
   root.classList.toggle('ch-busy', !!on);
   progress.classList.toggle('on', !!on);
   root.setAttribute('aria-busy', on ? 'true' : 'false');
  };
  const markControl = (control, on) => {
   if (!control || !root.contains(control)) return;
   if (on) {
    activeWasDisabled = !!control.disabled;
    control.classList.add('ch-loading');
    control.setAttribute('aria-busy', 'true');
    if ('disabled' in control) control.disabled = true;
   } else {
    control.classList.remove('ch-loading');
    control.removeAttribute('aria-busy');
    if ('disabled' in control) control.disabled = activeWasDisabled;
   }
  };
  root.addEventListener('pointerdown', e => {
   const c = e.target && e.target.closest && e.target.closest('button,select,input,textarea');
   if (c && root.contains(c)) activeControl = c;
  }, true);
  root.addEventListener('click', e => {
   const c = e.target && e.target.closest && e.target.closest('button');
   if (c && root.contains(c)) activeControl = c;
  }, true);
  root.addEventListener('change', e => {
   const c = e.target;
   if (c && root.contains(c)) activeControl = c;
  }, true);

  const nav = el('ch-nav');
  const sideState = el('ch-side-state');
  const sideAddr = el('ch-side-addr');
  const brandSub = span('', 'OpenWrt');
  const side = el('ch-side',
   el('ch-brand', el('ch-logo', ico('wifi')), el('', mk('b', '', 'HomeHub'), brandSub)),
   el('ch-side-status', el('ch-side-k', '当前网络'), sideState, sideAddr),
   nav,
   el('ch-side-foot',
    el('ch-side-links', link('OpenWrt 管理', 'status/overview', '', 'external'), link('退出', 'logout', '', 'logout'))
   )
  );

  const h1 = mk('h1', '', '运行概览');
  const p = mk('p', '', pageMeta[0].sub);
  const topStatus = el('ch-status-pill');
  const refreshBtn = button(null, null, 'ch-ghost ch-icon-btn');
  refreshBtn.appendChild(ico('refresh'));
  refreshBtn.title = '刷新状态';
  refreshBtn.setAttribute('aria-label', '刷新状态');
  refreshBtn.addEventListener('click', async () => {
   show('正在刷新状态…', 'busy');
   setBusy(true);
   refreshBtn.classList.add('ch-loading');
   refreshBtn.disabled = true;
   try { await reload(true); show('状态已刷新', 'ok'); } catch (e) { show('刷新失败，请稍后重试', 'err'); }
   finally {
    refreshBtn.classList.remove('ch-loading');
    refreshBtn.disabled = false;
    setBusy(false);
   }
  });
  const topbar = el('ch-topbar',
   el('ch-title', h1, p),
   el('ch-top-actions', topStatus, refreshBtn)
  );

  const guardTitle = mk('b', '', '新配置保护期');
  const guardSub = el('ch-sub', '');
  const guardConfirmBtn = button('确认连接正常', () => handleGuardAction('confirm', '已确认并保留新配置', 600), 'ch-primary');
  const guardRollbackBtn = button('立即回滚', () => handleGuardAction('rollback', '已恢复到保护前配置', 1200), 'ch-danger');
  const guardBanner = el('ch-guard-banner',
   el('ch-guard-main', el('ch-guard-heading', dot('warn'), guardTitle), guardSub),
   el('ch-guard-actions', guardConfirmBtn, guardRollbackBtn)
  );
  guardBanner.hidden = true;
  guardBanner.setAttribute('role', 'status');
  guardBanner.setAttribute('aria-live', 'assertive');

  const hero = el('ch-hero');
  const content = el('ch-content');
  const main = el('ch-main', topbar, guardBanner, hero, content);
  root.appendChild(el('ch-shell', side, main));
  root.appendChild(banner);
  root.appendChild(saveDock);

  const metric = (iconName, label, value) => el('ch-metric', el('ch-metric-label', ico(iconName), span('', label)), mk('b', '', value));
  const staticAvailable = () => !!(d.static && d.static.available);
  const staticNodeValue = () => staticAvailable() ? d.static.name : '';
  const formatNodeName = name => staticAvailable() && name === d.static.name ? staticLabel() : (name || '');
  const staticSummary = () => {
   if (!staticAvailable()) return { state: 'off', text: '未配置', services: [] };
   const services = STABLE_DEFS.filter(def => {
    const s = (d.stable || {})[def.key] || {};
    return s.enabled && s.node === d.static.name;
   }).map(def => def.label);
   let state = 'warn', text = '已接入，尚未测速';
   if (!d.static.loaded) text = '节点尚未载入代理核心';
   else if (d.static.checked && d.static.ok) {
    state = 'ok';
    text = '在线' + (d.static.delay ? ' · ' + d.static.delay + ' ms' : '');
   } else if (d.static.checked) {
    state = 'err';
    text = '当前不可用 · ' + (d.static.error || '连接失败');
   }
   return { state, text, services };
  };

  function top() {
   const sec = d.uptime || 0;
   const hrs = Math.floor(sec / 3600), mins = Math.floor(sec % 3600 / 60);
   const up = (hrs ? hrs + ' 小时 ' : '') + mins + ' 分钟';
   const title = sourceLabel(d);
   const sys = sysMeta();
   if (!hero.hidden) {
    replaceKids(hero,
     el('ch-hero-left',
      el('ch-eyebrow', ico('globe'), sys.brand),
      mk('h2', '', title),
      el('ch-hero-sub', span('', d.ip || '未获得地址'), span('ch-sep'), span('', '运行 ' + up))
     ),
     el('ch-metrics',
      metric('arrowDown', '局域网下载', rate[0]),
      metric('arrowUp', '局域网上传', rate[1]),
      metric('proxy', '分流模式', modes[d.mode] || d.mode || '—'),
      metric('globe', '当前节点', pickLabel())
     )
    );
   }
   const netState = d.online ? 'ok' : (d.wan || d.relay || (d.usb && d.usb.up) ? 'warn' : 'err');
   brandSub.textContent = sys.brand;
   brandSub.title = sys.brand;
   replaceKids(sideState, dot(netState), span('', title));
   sideAddr.textContent = d.ip || '未获得地址';
   replaceKids(topStatus, dot(netState), span('', d.online ? '分流服务运行中' : '分流服务待检查'));
  }

  async function reload(full) {
   const s = await statusCall();
   if (!s || s.error || !s.uptime) throw new Error('未能读取路由器状态');
   const t = Date.now(), dt = Math.max((t - prev) / 1000, 0.1);
   rate = ['tx', 'rx'].map(k => bytes(Math.max(0, Math.round(((Number(s[k]) || 0) - (Number(d[k]) || 0)) / dt))) + '/s');
   prev = t;
   const usbChanged = JSON.stringify(s.usb) !== JSON.stringify(d.usb);
   const backupChanged = JSON.stringify(s.backup) !== JSON.stringify(d.backup);
   const pauseChanged = !!s.adsPaused !== !!d.adsPaused;
   const eventsChanged = JSON.stringify(s.events || []) !== JSON.stringify(d.events || []);
   const snapshotsChanged = JSON.stringify(s.snapshots || []) !== JSON.stringify(d.snapshots || []);
   const netdiagChanged = JSON.stringify(s.netdiag || null) !== JSON.stringify(d.netdiag || null) || !!s.netdiagRunning !== !!d.netdiagRunning;
   const healChanged = JSON.stringify(s.heal || {}) !== JSON.stringify(d.heal || {});
   const notifyChanged = JSON.stringify(s.notify || {}) !== JSON.stringify(d.notify || {});
   d = s;
   top();
   updateGuard();
   if (s.job !== lastJob) {
    lastJob = s.job;
    if (!busy) show(s.job || '', s.job ? 'busy' : 'ok');
   }
   if (pauseRefresh) pauseRefresh();
   const safeToRepaint = !busy && !content.contains(document.activeElement) && !dockVisible && !content.querySelector('details[open]');
   if (full ||
    ((usbChanged || backupChanged) && [0, 1, 7].includes(page) && !content.contains(document.activeElement)) ||
    (pauseChanged && page === 4 && !content.contains(document.activeElement)) ||
    (eventsChanged && page === 0 && safeToRepaint) ||
    (snapshotsChanged && page === 7 && safeToRepaint) ||
    ((netdiagChanged || healChanged) && page === 1 && safeToRepaint) ||
    (notifyChanged && page === 6 && safeToRepaint)) paint();
  }

  function effectiveGuard() {
   const g = d && d.guard && typeof d.guard === 'object' ? d.guard : {};
   if (g.pending !== true) return { pending: false };
   if (g.id && resolvedGuardId && String(g.id) === resolvedGuardId) return { pending: false };
   return g;
  }

  function guardPending() {
   return effectiveGuard().pending === true;
  }

  function sendGuardHeartbeat(g) {
   const id = g && g.id ? String(g.id) : '';
   if (!id) return;
   const now = Date.now();
   if (lastHeartbeatId === id && now - lastHeartbeatAt < 5000) return;
   lastHeartbeatId = id;
   lastHeartbeatAt = now;
   try {
    Promise.resolve(change('guardHeartbeat', id, '')).catch(() => {});
   } catch (e) {}
  }

  function updateGuard() {
   const g = effectiveGuard();
   if (g.pending !== true) {
    guardBanner.hidden = true;
    if (guardTimer) { clearInterval(guardTimer); guardTimer = null; }
    guardDeadline = 0;
    shownGuardId = '';
    lastHeartbeatId = '';
    return;
   }
   const id = g.id ? String(g.id) : '';
   if (id !== shownGuardId || !guardDeadline) {
    shownGuardId = id;
    const deadline = Number(g.deadline);
    guardDeadline = Number.isFinite(deadline) && deadline > 0
     ? deadline
     : Math.floor(Date.now() / 1000) + Math.max(1, Number(g.remaining) || 90);
   }
   const remaining = Math.max(0, Math.ceil(guardDeadline - Date.now() / 1000));
   const label = String(g.label || g.summary || '新网络配置').trim() || '新网络配置';
   guardTitle.textContent = '新连接配置生效中 · 剩余 ' + remaining + ' 秒';
   guardSub.textContent = remaining > 0
    ? label + '：若无法保持联网，将自动恢复切换前的配置。请检查连接后确认保留。'
    : label + '：保护期已到，正在检查连接；也可以立即手动回滚。';
   guardConfirmBtn.disabled = g.ready === false;
   guardBanner.hidden = false;
   sendGuardHeartbeat(g);
   if (!guardTimer) {
    guardTimer = setInterval(() => {
     if (!root.isConnected) {
      clearInterval(guardTimer);
      guardTimer = null;
      return;
     }
     updateGuard();
    }, 1000);
   }
  }

  async function handleGuardAction(action, text, delay) {
   if (guardActionBusy) { show('正在处理配置保护，请稍候…', 'busy'); return false; }
   const g = effectiveGuard();
   if (g.pending !== true || !g.id) { updateGuard(); return false; }
   if (action === 'confirm' && g.ready === false) {
    show('新配置尚未应用完成，请稍候再确认', 'warn');
    return false;
   }
   guardActionBusy = true;
   const id = String(g.id);
   show(action === 'confirm' ? '正在确认新配置…' : '正在回滚到保护前配置…', 'busy');
   try {
    const r = await change('guard', action, JSON.stringify({ id }));
    if (r && r.error) { show(r.error, 'err'); return false; }
    resolvedGuardId = id;
    guardResolvedAt = Date.now();
    guardResolvedAction = action;
    d.guard = { pending: false };
    updateGuard();
    if (delay > 0) await wait(delay);
    let confirmed = true;
    try { await reload(true); } catch (e) { confirmed = false; }
    show(confirmed ? text : text + '，状态确认稍后自动刷新', confirmed ? 'ok' : 'warn');
    return r || true;
   } catch (e) {
    show('连接暂时中断，请重新连接后刷新确认', 'err');
    return false;
   } finally {
    guardActionBusy = false;
   }
  }

  function pendingText(op, fallback) {
   if (op.startsWith('usb')) return ({
    usbNet: '正在更新 USB 联网设置…',
    usbShare: '正在更新 USB 共享设置…',
    usbPriority: '正在更新联网优先级…',
    usbPair: '正在配对 iPhone…',
    usbDisk: '正在处理 USB 磁盘…',
    usbWrite: '正在更新 USB 写入权限…',
    usbBackup: '正在更新自动备份设置…'
   })[op] || '正在应用 USB 设置…';
   return ({
    diagnose: '正在体检并自动修复，请稍候…',
    adsPause: '正在暂停广告过滤…',
    adsResume: '正在恢复广告过滤…',
    stable: '正在更新服务固定节点开关…',
    aiNode: '正在更新 AI 固定节点…',
    backup: '正在生成配置备份…',
    policy: '正在保存并重载分流设置…',
    node: '正在切换节点…',
    countryauto: '正在重建国家节点组…',
    speed: '正在测速，约 15 秒…',
    update: '正在启动订阅和规则更新…',
    boost: '正在启动风扇加速…',
    relay: '正在连接无线网络，约 30 秒…',
    saved: '正在连接已保存的网络…',
    wired: '正在切换有线 WAN…',
    wifi: '正在保存无线设置…',
    subscription: '正在验证新订阅…',
    tailscale: '正在更新 Tailscale 状态…',
    schedule: '正在保存定时计划…',
    fixip: '正在更新 DHCP 固定 IP…',
    forget: '正在删除保存的网络…',
    guard: '正在处理配置保护…',
    events: '正在清空运行事件…',
    thermal: '正在保存温控设置…',
    notify: '正在处理通知设置…',
    netdiag: '正在运行网络诊断…',
    watchdog: '正在更新联网自愈设置…',
    snapshot: '正在处理配置快照…'
   })[op] || (fallback ? '正在处理：' + fallback + '…' : '正在处理…');
  }

  async function act(op, value = '', extra = '', text = '已保存', delay = 700) {
   if (op !== 'guard' && guardPending()) {
    show('当前网络配置仍在保护确认期，请先确认连接正常或立即回滚', 'warn');
    return false;
   }
   if (busy) { show('正在处理上一个操作，请稍候…', 'busy'); return false; }
   let guardActionId = '';
   if (op === 'guard' && (value === 'confirm' || value === 'rollback')) {
    const pendingGuard = effectiveGuard();
    guardActionId = pendingGuard.id ? String(pendingGuard.id) : '';
   }
   busy = true;
   const actStartedAt = Date.now();
   const control = activeControl;
   markControl(control, true);
   setBusy(true);
   const pending = pendingText(op, text);
   show(pending, 'busy');
   try {
    const r = await change(op, String(value), String(extra));
    if (r && r.error) { show(op === 'notify' ? maskUrls(r.error) : r.error, 'err'); return false; }
    if (op === 'guard' && guardActionId && r && !r.error) {
     resolvedGuardId = guardActionId;
     d.guard = { pending: false };
     updateGuard();
    } else if (r && r.guard) {
     d.guard = r.guard;
     updateGuard();
    }
    if (delay > 0) await wait(delay);
    let confirmed = true;
    try { await reload(true); } catch (e) { confirmed = false; }
    if (op !== 'guard' && guardResolvedAction === 'rollback' && guardResolvedAt >= actStartedAt) {
     show('配置已回滚到保护前状态', 'warn');
    } else {
     show(confirmed ? text : text + '，状态确认稍后自动刷新', confirmed ? 'ok' : 'warn');
    }
    return r || true;
   } catch (e) {
    show('连接暂时中断，请重新连接后刷新确认', 'err');
    return false;
   } finally {
    markControl(control, false);
    activeControl = null;
    busy = false;
    setBusy(false);
   }
  }

  function settings(mode = d.mode, ads = d.ads, adsForeign = d.adsForeign, white = d.white, black = d.black, direct = d.direct, custom = d.customRules, extra = null) {
   const payload = { ads, adsForeign, white, black, direct, rules: Array.isArray(custom) ? custom : [] };
   if (extra && typeof extra === 'object') Object.assign(payload, extra);
   return act('policy', mode, JSON.stringify(payload), '设置已保存并生效', 4500);
  }

  function jump(i) {
   page = i;
   if (!busy) show('');
   paint(true);
   try { if (window.scrollTo && !/jsdom/i.test(window.navigator.userAgent || '')) window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) {}
  }

  function renderNav() {
   replaceKids(nav, ...navItems.map(([label, iconName], i) => {
    const b = button(null, () => jump(i), page === i ? 'on' : '');
    b.appendChild(ico(iconName));
    b.appendChild(span('', label));
    if (i === 2) b.appendChild(span('ch-badge', d.mode === 'all' ? '全局' : d.mode === 'direct' ? '关闭' : '直连'));
    if (i === 5 && Array.isArray(d.clients) && d.clients.length) b.appendChild(span('ch-badge', d.clients.length + ' 台'));
    if (i === 6) b.appendChild(span('ch-badge', d.tailscale && d.tailscale.online ? '已连接' : '离线'));
    return b;
   }));
  }

  function paint(animate = false) {
   pauseRefresh = null;
   hideSaveDock();
   renderNav();
   const meta = pageMeta[page] || pageMeta[0];
   h1.textContent = meta.title;
   p.textContent = meta.sub;
   hero.hidden = page !== 0;
   top();
   replaceKids(content);
   if (animate) {
    content.classList.remove('ch-page-enter');
    void content.offsetWidth;
    content.classList.add('ch-page-enter');
   }
   const add = (...nodes) => content.append(...nodes.filter(Boolean));
   const picked = pickLabel();

   if (page === 0) {
    const diag = d.diagnosis && Array.isArray(d.diagnosis.items) && d.diagnosis.items.length ? d.diagnosis : null;
    const diagBtn = button(diag ? '重新体检并修复' : '体检并修复', async () => {
     const res = await act('diagnose', 'repair', '', '体检完成', 600);
     if (res && res.summary) {
      const fixes = Array.isArray(res.repaired) && res.repaired.length ? '，已自动修复 ' + res.repaired.length + ' 项' : '';
      show('体检完成：' + res.summary + fixes, res.ok ? 'ok' : 'warn');
     }
    }, 'ch-primary');
    diagBtn.prepend(ico('activity'));
    const diagErr = diag && diag.items.some(x => x.state === 'err');
    const diagCard = wideWith('一键体检与自动修复', '检查上网、代理、DNS、IPv6、规则、远程访问、USB、温控、空间和配置备份', diagBtn,
     diag ? el('ch-diag-summary',
      el('', mk('b', '', diag.summary || '体检完成'), span('ch-sub', '上次体检 ' + fmtEpoch(diag.time) + (Array.isArray(diag.repaired) && diag.repaired.length ? ' · 已修复：' + diag.repaired.join('、') : ''))),
      status(diagErr ? '需要处理' : diag.ok ? '核心正常' : '建议关注', diagErr ? 'err' : diag.ok ? 'ok' : 'warn')
     ) : note('还没有体检记录。点击右上角按钮会检查并自动修复常见问题。'),
     diag ? el('ch-diag-grid', ...diag.items.map(it => el('ch-diag-item', dot(it.state || 'warn'), el('ch-row-main', mk('b', '', it.label || it.id || '检查项'), span('ch-sub', it.detail || ''))))) : null
    );
    const thermal = d.thermal && typeof d.thermal === 'object' ? d.thermal : {};
    const fallbackThresholds = [55, 65, 72, 80];
    let initialThresholds = Array.isArray(thermal.thresholds) && thermal.thresholds.length === 4
     ? thermal.thresholds.map(Number)
     : fallbackThresholds.slice();
    if (initialThresholds.some((v, index, list) => !Number.isInteger(v) || v < 40 || v > 90 || (index > 0 && v - list[index - 1] < 3))) {
     initialThresholds = fallbackThresholds.slice();
    }
    const initialHysteresisRaw = Number(thermal.hysteresis);
    const initialHysteresis = Number.isInteger(initialHysteresisRaw) && initialHysteresisRaw >= 2 && initialHysteresisRaw <= 8
     ? initialHysteresisRaw
     : 3;
    const fanNow = thermal.fan !== undefined && Number.isFinite(Number(thermal.fan)) ? Number(thermal.fan) : d.fan;
    const fanText = fanNow === undefined || fanNow === null || !Number.isFinite(Number(fanNow)) ? '—' : Number(fanNow) + ' / 4';
    const boostNow = typeof thermal.boost === 'boolean' ? thermal.boost : !!d.boost;
    const tempUnavailable = thermal.tempValid === false || d.tempValid === false;
    const currentTemp = Number.isFinite(Number(thermal.temp)) && Number(thermal.temp) > 0 ? thermal.temp : d.temp;
    const boostBtn = button(boostNow ? '正在加速' : '加速 1 分钟', () => act('boost', '', '', '已启动风扇加速'), boostNow ? 'ch-ghost' : 'ch-secondary');
    if (boostNow) boostBtn.disabled = true;
    const thresholdInputs = initialThresholds.map((value, index) => {
     const control = input('number', '', String(value));
     control.min = '40';
     control.max = '90';
     control.step = '1';
     control.inputMode = 'numeric';
     control.setAttribute('aria-label', '风扇阈值 ' + (index + 1));
     return control;
    });
    const hysteresisInput = input('number', '', String(initialHysteresis));
    hysteresisInput.min = '2';
    hysteresisInput.max = '8';
    hysteresisInput.step = '1';
    hysteresisInput.inputMode = 'numeric';
    hysteresisInput.setAttribute('aria-label', '温控回差');
    const thermalDirty = () => thresholdInputs.some((control, index) => control.value.trim() !== String(initialThresholds[index])) ||
     hysteresisInput.value.trim() !== String(initialHysteresis);
    const validateThermal = () => {
     const raw = thresholdInputs.map(control => control.value.trim());
     if (raw.some(value => !/^\d+$/.test(value))) return { error: '温度阈值必须是整数摄氏度' };
     const values = raw.map(Number);
     if (values[0] < 40 || values[0] > 75 || values[3] < 70 || values[3] > 90) {
      return { error: '安全范围为 40–90°C，最低档不高于 75°C' };
     }
     for (let i = 1; i < values.length; i++) {
      if (values[i] - values[i - 1] < 3) return { error: '相邻档位至少相差 3°C' };
     }
     const hraw = hysteresisInput.value.trim();
     if (!/^\d+$/.test(hraw)) return { error: '回差需为 2 至 8°C 的整数' };
     const hysteresis = Number(hraw);
     if (hysteresis < 2 || hysteresis > 8) return { error: '回差需为 2 至 8°C 的整数' };
     return { thresholds: values, hysteresis };
    };
    const saveThermal = () => {
     const checked = validateThermal();
     if (checked.error) { show(checked.error, 'err'); return false; }
     return act('thermal', 'save', JSON.stringify({ thresholds: checked.thresholds, hysteresis: checked.hysteresis }), '温控设置已保存', 0);
    };
    const syncThermalDirty = () => {
     if (thermalDirty()) showSaveDock(saveThermal, '有未保存修改');
     else hideSaveDock();
    };
    thresholdInputs.forEach(control => control.addEventListener('input', syncThermalDirty));
    hysteresisInput.addEventListener('input', syncThermalDirty);
    const thermalDetails = mk('details', 'ch-details',
     mk('summary', '', '自定义温控阈值与风扇曲线'),
     el('ch-details-body',
      el('ch-form-grid',
       ...thresholdInputs.map((control, index) => field('阈值 ' + (index + 1), control)),
       el('ch-span-2', field('回差（°C）', hysteresisInput, '温度回落超过该值后降低一档'))
      ),
      note('相邻阈值至少相差 3°C，最高不超过 90°C；温度达到 90°C 时强制全速。'),
      el('ch-form-actions', button('保存温控曲线', saveThermal, 'ch-primary'))
     )
    );
    const memoryRaw = Number(d.memory);
    const hasMemory = d.memory !== undefined && d.memory !== null && d.memory !== '' && Number.isFinite(memoryRaw);
    const memoryPct = hasMemory ? Math.max(0, Math.min(100, memoryRaw)) : 0;
    const memoryFill = el('');
    memoryFill.style.width = memoryPct + '%';
    const thermalCard = card('系统资源', '内存、存储与温控状态',
     el('ch-mem-head', el('ch-label', '运行内存'), mk('b', 'ch-mem-val', hasMemory ? Math.round(memoryPct) + '%' : '—')),
     el('ch-sub', '已使用'),
     el('ch-bars', memoryFill),
     el('ch-stat-grid',
      el('ch-stat', span('', '可写空间'), mk('b', '', fmtMB(d.free))),
      el('ch-stat', span('', '处理器温度'), mk('b', '', tempUnavailable ? '传感器异常' : fmtTemp(currentTemp)))
     ),
     row('风扇与温控', '自动温控 ' + initialThresholds.join(' / ') + '°C · 当前档位 ' + fanText, boostBtn),
     thermalDetails
    );
    const relaySaved = !!d.active && Array.isArray(d.profiles) && d.profiles.some(p => p.id === d.active);
    const relayNeedsSave = !!(d.relay && !relaySaved);
    const weekDays = [['周一', 1], ['周二', 2], ['周三', 3], ['周四', 4], ['周五', 5], ['周六', 6], ['周日', 0]];
    const scheduleRaw = typeof d.schedule === 'string' ? d.schedule.trim() : '';
    const legacySchedule = scheduleRaw.match(/^(\d{2}:\d{2})$/);
    const weeklySchedule = scheduleRaw.match(/^([0-6](?:,[0-6])*)\s+(\d{2}:\d{2})$/);
    const scheduleActive = !!(legacySchedule || weeklySchedule);
    const selectedDays = new Set(legacySchedule ? weekDays.map(d => d[1]) : weeklySchedule ? weeklySchedule[1].split(',').map(Number) : weekDays.map(d => d[1]));
    const hour = input('time', '', legacySchedule ? legacySchedule[1] : weeklySchedule ? weeklySchedule[2] : '04:00');
    const dayButtons = weekDays.map(([label, value]) => {
     const b = button(label, null, 'ch-day-btn' + (selectedDays.has(value) ? ' on' : ''));
     b.dataset.day = String(value);
     b.setAttribute('aria-pressed', selectedDays.has(value) ? 'true' : 'false');
     b.addEventListener('click', () => {
      if (b.disabled) return;
      const on = !selectedDays.has(value);
      if (on) selectedDays.add(value); else selectedDays.delete(value);
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
     });
     return b;
    });
    const [scheduleWrap, enable] = toggle('启用定时重启', scheduleActive, '仅选中的星期会执行重启，重启会结束临时中继');
    const syncScheduleControls = () => {
     hour.disabled = !enable.checked;
     dayButtons.forEach(b => { b.disabled = !enable.checked; });
    };
    syncScheduleControls();
    enable.addEventListener('change', syncScheduleControls);
    const saveSchedule = button('保存计划', () => {
     if (!enable.checked) return act('schedule', 'off', '', '定时计划已保存');
     if (relayNeedsSave) { show('请先在联网页保存当前中继，再启用定时重启', 'warn'); return false; }
     if (!selectedDays.size) { show('请至少选择一个重启日期', 'warn'); return false; }
     if (!/^\d{2}:\d{2}$/.test(hour.value)) { show('请选择有效时间', 'warn'); return false; }
     const days = weekDays.filter(d => selectedDays.has(d[1])).map(d => d[1]);
     return act('schedule', JSON.stringify({ days, time: hour.value }), '', '定时计划已保存');
    }, 'ch-primary');
    const eventKinds = {
     boot: '启动', relay: '中继', subscription: '订阅', thermal: '温控', heal: '自愈',
     guard: '保护', snapshot: '快照', notify: '通知', system: '系统', schedule: '定时'
    };
    const eventList = (Array.isArray(d.events) ? d.events.slice() : [])
     .sort((a, b) => Number(b && b.time || 0) - Number(a && a.time || 0))
     .slice(0, 12);
    const eventState = level => level === 'err' ? 'err' : level === 'warn' ? 'warn' : level === 'ok' ? 'ok' : 'off';
    const eventsClearBtn = button('清空', async () => {
     if (!askConfirm('清空全部运行事件？')) return false;
     const res = await act('events', 'clear', '', '运行事件已清空', 0);
     if (res) {
      d.events = [];
      if (page === 0) paint();
     }
     return res;
    }, 'ch-ghost ch-mini');
    eventsClearBtn.disabled = !eventList.length;
    const eventsCard = wideWith('运行事件', '记录重启、中继、保护、自愈、通知等最近操作；自动裁剪为最近约 100 条', eventsClearBtn,
     eventList.length
      ? el('ch-event-list', ...eventList.map(ev => el('ch-event-row',
       dot(eventState(ev && ev.level)),
       el('ch-event-main',
        mk('b', '', String(ev && ev.message || '运行记录')),
        span('ch-sub', eventKinds[ev && ev.kind] || String(ev && ev.kind || '系统'))
       ),
       span('ch-event-time', fmtEpoch(ev && ev.time))
      )))
      : empty('暂无运行事件', '重启、中继切换、自愈、回滚和通知结果会记录在这里。')
    );
    add(
     diagCard,
     thermalCard,
     card('定时重启', '选择每周哪几天以及几点自动重启',
      scheduleWrap,
      relayNeedsSave ? note('当前使用临时中继，重启后不会自动重连。请先在「联网」页重新连接，并勾选「保存到路由器，重启时自动连接」。') : null,
      field('重启日期', el('ch-day-grid', ...dayButtons), '至少选择一天，按路由器本地时间执行'),
      field('重启时间', hour),
      el('ch-form-actions', saveSchedule)
     ),
     eventsCard
    );
   } else if (page === 1) {
    const lan = lanMeta();
    const usb = d.usb || {};
    const wiredBtn = button('关闭无线中继', () => {
     if (askConfirm('关闭中继后需要 WAN 或 USB 联网。继续？')) return act('wired', '', '', '无线中继已关闭，状态已刷新', 7000);
    }, 'ch-ghost');
    if (!d.relay) wiredBtn.disabled = true;
    const [netWrap, net] = toggle('USB 联网', usb.enabled, 'iPhone 开启个人热点后解锁并信任此设备。安卓开启 USB 网络共享。');
    net.onchange = async () => {
     net.disabled = true;
     const ok = await act('usbNet', net.checked ? 'on' : 'off', '', net.checked ? 'USB 联网已开启' : 'USB 联网已关闭');
     if (!ok) net.checked = !net.checked;
     net.disabled = false;
    };
    const priority = select([['auto', '自动 · 有线 WAN → USB → 无线中继'], ['usbwan', '优先 USB'], ['office_tmp', '优先无线中继']]);
    priority.value = usb.preferred || 'auto';
    priority.onchange = async () => {
     if (!await act('usbPriority', priority.value, '', '联网优先级已更新')) priority.value = usb.preferred;
    };
    const connection = usb.up ? usb.ip : !usb.netReady ? '驱动待检查' : !usb.enabled ? '已关闭' : usb.driver ? '已检测到手机，等待分配地址' : '未检测到 USB 设备';
    const connectionHint = usb.up ? 'USB 联网正在工作' : usb.driver ? '已识别到手机网卡，请保持热点或 USB 网络共享开启' : usb.enabled ? '请确认数据线支持数据传输，并在手机上开启个人热点或 USB 网络共享' : '打开上方开关后才会尝试识别手机';
    const pair = button('配对 iPhone', () => act('usbPair', '', '', '已发送 iPhone 配对请求', 2000), 'ch-secondary');
    add(wide('联网方式与优先级', '当前使用 · ' + sourceLabel(d),
     el('ch-rows',
      row('有线 WAN · 自动获取 IP', '默认优先使用有线网络', status(d.wan ? '已连接' : '未连接', d.wan ? 'ok' : 'warn')),
      row('USB 联网', connectionHint, status(connection, usb.up ? 'ok' : 'warn')),
      row('无线中继', d.relay ? '当前上游：' + (d.ssid || '未知') : '当前未连接', status(d.relay ? '已连接' : '待机', d.relay ? 'ok' : 'warn'))
     ),
     netWrap,
     field('上网优先级', priority, '优先线路断开后，自动使用可用线路。'),
     el('ch-form-actions', pair, wiredBtn)
    ));

    const netdiag = d.netdiag && typeof d.netdiag === 'object' ? d.netdiag : null;
    const heal = d.heal && typeof d.heal === 'object' ? d.heal : {};
    const diagRunning = !!d.netdiagRunning;
    const runDiagBtn = button(diagRunning ? '诊断进行中…' : '运行网络诊断', async () => {
     const res = await act('netdiag', 'run', '', '网络诊断已开始', 0);
     if (!res) return false;
     show('正在运行网络诊断，完成后会自动刷新结果', 'busy');
     return res;
    }, 'ch-primary');
    runDiagBtn.prepend(ico('activity'));
    runDiagBtn.disabled = diagRunning;
    const diagItems = netdiag && Array.isArray(netdiag.items) ? netdiag.items : [];
    const diagServices = netdiag && Array.isArray(netdiag.services) ? netdiag.services : [];
    const diagAll = diagItems.concat(diagServices);
    const diagHasErr = diagAll.some(item => item && item.state === 'err');
    const diagHasWarn = diagAll.some(item => item && item.state === 'warn');
    const diagTone = diagHasErr ? 'err' : diagHasWarn ? 'warn' : 'ok';
    const directExitInfo = netdiag && netdiag.exit && netdiag.exit.direct ? netdiag.exit.direct : (netdiag && (netdiag.direct || netdiag.exit));
    const proxyExitInfo = netdiag && netdiag.exit && netdiag.exit.proxy ? netdiag.exit.proxy : (netdiag && netdiag.proxy);
    const exitText = exit => {
     if (!exit || !exit.ip) return '未探测';
     return exit.ip + (exit.region ? ' · ' + exit.region : '');
    };
    const diagState = state => ['ok', 'warn', 'err', 'off'].includes(state) ? state : 'warn';
    const diagBody = netdiag ? [
     el('ch-diag-summary',
      el('', mk('b', '', netdiag.summary || (netdiag.ok ? '出口与分流正常' : '网络诊断有待关注项')),
       span('ch-sub', '上次诊断 ' + fmtEpoch(netdiag.time) + ' · 公网出口由第三方服务查询')),
      status(diagHasErr ? '发现异常' : diagHasWarn ? '建议关注' : '核心正常', diagTone)
     ),
     el('ch-stat-grid',
      el('ch-stat', span('', '直连出口'), mk('b', '', exitText(directExitInfo))),
      el('ch-stat', span('', '代理出口'), mk('b', '', exitText(proxyExitInfo)))
     ),
     diagItems.length
      ? el('ch-diag-grid', ...diagItems.map(item => el('ch-diag-item', dot(diagState(item.state)), el('ch-row-main', mk('b', '', item.label || item.id || '检查项'), span('ch-sub', item.detail || '')))))
      : null,
     diagServices.length
      ? el('ch-diag-block',
       mk('h4', 'ch-section-title', '稳定服务实际出口'),
       el('ch-diag-grid', ...diagServices.map(item => el('ch-diag-item', dot(diagState(item.state)), el('ch-row-main', mk('b', '', item.label || item.key || '服务'), span('ch-sub', item.detail || '')))))
      )
      : null
    ] : empty('尚未运行网络诊断', '点击右上角按钮检查直连出口、代理出口、DNS、国内直连和稳定服务线路。');
    const [healWrap, healToggle] = toggle('断网自动修复', heal.enabled !== false, '连续约 3 分钟无法上网时，优先重连已保存中继，再检查 WAN/DHCP 与代理核心；带冷却避免反复重启。');
    healToggle.onchange = async () => {
     const want = healToggle.checked;
     healToggle.disabled = true;
     const saved = await act('watchdog', want ? 'on' : 'off', '', want ? '联网自愈已开启' : '联网自愈已关闭', 0);
     if (!saved) {
      if (root.contains(healToggle)) {
       healToggle.checked = !want;
       healToggle.disabled = false;
      }
      return;
     }
     d.heal = Object.assign({}, d.heal || {}, { enabled: want });
     if (page === 1) paint();
    };
    const healOffline = Number(heal.offlineSince) > 0;
    const healCooling = Number(heal.cooldownUntil) > Math.floor(Date.now() / 1000);
    const healEnabled = heal.enabled !== false;
    const healStateLabel = healOffline ? ('检测到异常' + (heal.lastReason ? ' · ' + heal.lastReason : '')) :
     (healCooling ? '冷却中' : healEnabled ? '持续监测' : '已关闭');
    const healStateTone = healOffline || healCooling ? 'warn' : healEnabled ? 'ok' : 'off';
    const healLastAction = heal.lastAction
     ? String(heal.lastAction) + (Number(heal.lastActionAt) > 0 ? ' · ' + fmtEpoch(heal.lastActionAt) : '')
     : '暂无自动修复动作';
    const healCard = wideWith('网络诊断与自愈', '主动检查出口、DNS 与稳定服务线路，并在连续断网时按顺序自动修复', runDiagBtn,
     diagRunning ? note('诊断正在运行，完成后会自动刷新结果。') : null,
     diagBody,
     el('ch-heal-box',
      mk('h4', 'ch-section-title', '联网自愈'),
      healWrap,
      el('ch-rows',
       row('当前状态', '后台维护会持续检查联网状态', status(healStateLabel, healStateTone)),
       row('最近检查', '每分钟由后台维护更新', fmtEpoch(heal.lastCheck)),
       row('最近自动修复', healLastAction, healCooling ? '冷却至 ' + fmtEpoch(heal.cooldownUntil) : '未在冷却')
      ),
      note('只在连续异常达到阈值后动作，不会自动重启路由器；存在保护期、正在切换网络或开机初期时会自动避让。')
     )
    );
    add(healCard);

    const results = el('ch-scan-list'), pickedNet = el('ch-picked');
    pickedNet.hidden = true;
    const scan = button('扫描附近 Wi-Fi', async () => {
     scan.disabled = true;
     replaceKids(results, note('扫描中，可能需要十几秒…'));
     replaceKids(pickedNet);
     pickedNet.hidden = true;
     try {
      const r = await scanCall();
      replaceKids(results);
      const nets = Array.isArray(r.items) ? r.items : [];
      if (!nets.length) { results.append(note('未发现网络，请稍后再试')); show('未发现可用无线网络', 'warn'); return; }
      show('发现 ' + nets.length + ' 个无线网络', 'ok');
      nets.forEach((n, i) => {
       const restricted = n.band === 5 && n.channel >= 52 && n.channel <= 144;
       const b = button('选择', () => {
        const pass = input('password', '输入上游 Wi-Fi 密码');
        const [rememberWrap, box] = toggle('保存到路由器，重启时自动连接', false);
        const connectBtn = button('连接此网络', () => act('relay', i + 1, JSON.stringify({ key: pass.value, remember: box.checked, ssid: n.ssid, band: n.band }), '无线连接已提交，当前状态已刷新', 31000), 'ch-primary');
        const cancelBtn = button('取消', () => { pickedNet.hidden = true; replaceKids(pickedNet); }, 'ch-ghost');
        pickedNet.hidden = false;
        replaceKids(pickedNet,
         el('ch-picked-head', el('', mk('b', '', n.ssid), span('ch-sub', (n.band === 2 ? '2.4 GHz' : '5 GHz') + ' · ' + n.signal + ' dBm')), span('ch-chip', n.enc === 'none' ? '开放网络' : '需要密码')),
         n.enc === 'none' ? note('这是开放网络，无需密码。') : field('Wi-Fi 密码', pass),
         rememberWrap,
         el('ch-form-actions', connectBtn, cancelBtn)
        );
        if (pickedNet.scrollIntoView) pickedNet.scrollIntoView({ block: 'center', behavior: 'smooth' });
       }, 'ch-secondary');
       b.disabled = restricted || n.enc === 'unsupported';
       results.append(el('ch-scan-item',
        el('ch-row-main',
         el('ch-label', n.ssid),
         el('ch-sub', (n.band === 2 ? '2.4 GHz' : '5 GHz') + ' · 信道 ' + (n.channel || '—') + ' · ' + n.signal + ' dBm · ' + (restricted ? 'DFS 请选 2.4G' : n.enc))
        ), b
       ));
      });
     } catch (e) {
      replaceKids(results, note('扫描超时，请重试'));
      show('扫描超时，请重试', 'err');
     } finally {
      scan.disabled = false;
     }
    }, 'ch-primary');
    scan.prepend(ico('search'));
    add(wide('连接新网络', '默认仅本次使用；切换前会自动创建保护快照，若 90 秒内无法联网将自动恢复。建议用另一频段操作。',
     el('ch-links', scan),
     pickedNet,
     results
    ));

    const n0 = input('text', '2.4 GHz 名称', d.ap0);
    const n1 = input('text', '5 GHz 名称', d.ap1);
    const key = input('password', '不填则保留密码');
    const [sameWrap, same] = toggle('两个频段共用同一名称', d.ap0 === d.ap1, '开启后 5 GHz 名称跟随 2.4 GHz');
    n1.disabled = same.checked;
    same.addEventListener('change', () => { n1.disabled = same.checked; });
    const applyWifi = () => {
     if (askConfirm('修改后无线会短暂中断，临时中继会结束。系统会先创建保护快照，若 90 秒内无法联网将自动恢复。确认保存？')) {
      return act('wifi', '', JSON.stringify({ n0: n0.value, n1: same.checked ? n0.value : n1.value, key: key.value }), '无线设置已保存，请重新连接 Wi-Fi', 8000);
     }
    };
    const wifiCard = card('本机 Wi-Fi', '修改路由器发射的无线网络',
     sameWrap,
     el('ch-form-grid',
      field('2.4 GHz 名称', n0),
      field('5 GHz 名称', n1),
      el('ch-span-2', field('新无线密码 · 两个频段共用', key, '留空则保留现有密码'))
     ),
     el('ch-form-actions', button('保存无线设置', applyWifi, 'ch-primary')),
     note('修改后需要重新连接 Wi-Fi；如果当前使用临时中继，中继会结束。修改前会自动创建保护快照，并进入 90 秒保护确认期。')
    );
    const profiles = Array.isArray(d.profiles) ? d.profiles : [];
    const savedCard = card('已保存的网络', '断电重启后会自动连接已记住的网络',
     profiles.length ? el('ch-rows', ...profiles.map(prof => row(prof.name, prof.id === d.active ? '开机自动连接' : '已保存的中继',
       el('ch-links',
        button('连接', () => act('saved', prof.id, '', '已切换到保存的无线网络，状态已刷新', 30000), 'ch-secondary'),
        button('忘记', () => { if (askConfirm('删除保存的中继？')) return act('forget', prof.id, '', '已删除保存的网络'); }, 'ch-danger')
       )))) : empty('暂无已保存的网络', '在“连接新网络”中勾选保存后，会出现在这里。')
    );
    add(wifiCard, savedCard);
   } else if (page === 2) {
    const modeGrid = el('ch-mode-grid', ...Object.keys(modes).map(k => {
     const b = button(null, async () => {
      if (d.mode === k && !busy) { show('当前已是「' + modes[k] + '」模式', 'ok'); return false; }
      const old = d.mode;
      modeGrid.querySelectorAll('button.ch-mode').forEach(x => x.classList.toggle('on', x === b));
      const ok = await settings(k);
      if (!ok && root.contains(b)) modeGrid.querySelectorAll('button.ch-mode').forEach(x => x.classList.toggle('on', x.dataset.mode === old));
     }, 'ch-mode' + (d.mode === k ? ' on' : ''));
     b.dataset.mode = k;
     b.appendChild(mk('b', '', modes[k]));
     b.appendChild(span('', modeDesc[k]));
     return b;
    }));
    add(wide('代理模式', '选择流量分流方式',
     modeGrid,
     note('国内直连模式下，境外流量使用选定节点。全局代理保留局域网、广告和自定义例外。')
    ));

    const nodes = el('ch-node-grid');
    const search = input('search', '搜索节点或地区');
    const allNodes = Array.isArray(d.nodes) ? d.nodes : [];
    const countries = Array.isArray(d.countries) ? d.countries : [];
    const scopeInfo = el('ch-sub', '');
    scopeInfo.style.margin = '2px 0 4px';
    const countrySel = select([['', '全部节点'], ...countries.map(c => [c.label, c.label + '（' + c.count + ' 个）'])]);
    const activeCountry = d.selected === 'CountryAuto' && d.countryAuto && countries.some(c => c.label === d.countryAuto) ? d.countryAuto : '';
    countrySel.value = activeCountry;
    const liveNode = d.selected === 'Auto' ? d.auto : d.selected === 'CountryAuto' ? d.countryNow : d.selected;
    const currentNodeSub = el('ch-sub', picked);
    const currentNodeStatus = status(d.mode === 'direct' ? '已停用' : '生效中', d.mode === 'direct' ? 'warn' : 'ok');
    const drawNodes = () => {
     replaceKids(nodes);
     if (!allNodes.length) {
      scopeInfo.textContent = '尚未导入节点';
      search.placeholder = '导入订阅后可搜索节点';
      nodes.appendChild(empty('暂无可用节点', '请先在下方“订阅与更新”中导入兼容 Clash YAML 的订阅。'));
      return;
     }
     const selectedCountry = countrySel.value;
     const scoped = selectedCountry ? allNodes.filter(n => n.country === selectedCountry) : allNodes;
     const list = scoped.slice().sort((a, b) => (a.delay || 99999) - (b.delay || 99999));
     const q = search.value.trim().toLowerCase();
     const filtered = list.filter(n => n.name.toLowerCase().includes(q));
     scopeInfo.textContent = '当前显示 ' + filtered.length + ' 个节点' + (selectedCountry ? ' · ' + selectedCountry : '');
     search.placeholder = selectedCountry ? '在' + selectedCountry + '节点中搜索' : '搜索节点或地区';
     if (!filtered.length) { nodes.appendChild(note(selectedCountry ? '这个国家暂无可匹配的节点' : '没有匹配的节点')); return; }
     filtered.forEach(n => {
      const active = !!liveNode && liveNode === n.name;
      const b = button(null, async () => {
       if (active && !busy) { show('当前已使用该节点', 'ok'); return false; }
       const oldMode = visualMode, oldCountry = visualCountry;
       const oldActive = nodes.querySelector('button.ch-node.on');
       nodes.querySelectorAll('button.ch-node.on').forEach(x => {
        x.classList.remove('on');
        x.setAttribute('aria-pressed', 'false');
       });
       b.classList.add('on');
       b.dataset.active = '1';
       b.setAttribute('aria-pressed', 'true');
       currentNodeSub.textContent = n.name;
       setChip(currentNodeStatus, '切换中', 'warn');
       visualMode = n.name;
       syncAutoVisual();
       const ok = await act('node', n.name, '', '节点已切换，新连接生效');
       if (ok && oldActive) oldActive.removeAttribute('data-active');
       if (!ok && root.contains(b)) {
        b.classList.remove('on');
        b.removeAttribute('data-active');
        b.setAttribute('aria-pressed', 'false');
        if (oldActive) {
         oldActive.classList.add('on');
         oldActive.setAttribute('aria-pressed', 'true');
        }
        currentNodeSub.textContent = picked;
        setChip(currentNodeStatus, d.mode === 'direct' ? '已停用' : '生效中', d.mode === 'direct' ? 'warn' : 'ok');
        visualMode = oldMode;
        visualCountry = oldCountry;
        syncAutoVisual();
       }
      }, 'ch-node' + (active ? ' on' : ''));
      if (active) b.dataset.active = '1';
      b.setAttribute('aria-pressed', active ? 'true' : 'false');
      if (n.kind) b.title = n.kind;
      const nodeState = n.alive === false ? 'err' : (n.delay === 0 ? 'warn' : 'ok');
      const nodeDot = span('ch-dot ch-node-dot ' + nodeState);
      b.appendChild(el('ch-node-name', nodeDot, span('', n.name)));
      b.appendChild(span('ch-node-meta', active ? '正在使用' + (n.delay ? ' · ' + n.delay + ' ms' : '') : (n.delay ? n.delay + ' ms' : '暂无测速')));
      nodes.appendChild(b);
     });
    };
    search.addEventListener('input', drawNodes);
    const speedBtn = button('重新测速', () => act('speed', '', '', '测速完成，节点延迟已刷新', 15000), 'ch-ghost');
    speedBtn.prepend(ico('refresh'));
    speedBtn.disabled = !allNodes.length;
    const hyCount = allNodes.filter(n => /hysteria/i.test(n.kind || '')).length;
    const nodeDesc = '共 ' + allNodes.length + ' 个节点' + (hyCount ? ' · ' + hyCount + ' 个 Hysteria2' : '') + ' · 延迟来自路由器测速';
    const globalActive = d.selected === 'Auto';
    const countryActive = d.selected === 'CountryAuto';
    const globalDot = dot(globalActive ? 'ok' : 'off');
    const countryDot = dot(countryActive ? 'ok' : 'off');
    let visualMode = d.selected || '', visualCountry = d.countryAuto || '';
    const globalBtn = button(globalActive ? '使用中' : '启用', async () => {
     if (d.selected === 'Auto' && !busy) { show('当前已启用全球自动最快节点', 'ok'); return false; }
     const oldMode = visualMode, oldCountry = visualCountry;
     visualMode = 'Auto';
     syncAutoVisual();
     const ok = await act('node', 'Auto', '', '已切换到全球自动最快节点');
     if (!ok && root.contains(globalBtn)) { visualMode = oldMode; visualCountry = oldCountry; syncAutoVisual(); }
    }, globalActive ? 'ch-primary' : 'ch-secondary');
    globalBtn.disabled = globalActive;
    const countryBtn = button('启用', async () => {
     const selected = countrySel.value;
     if (!selected) { show('请先选择国家', 'warn'); return false; }
     if (d.selected === 'CountryAuto' && d.countryAuto === selected && !busy) { show('已在使用该国自动选择', 'ok'); return false; }
     const oldMode = visualMode, oldCountry = visualCountry;
     visualMode = 'CountryAuto';
     visualCountry = selected;
     syncAutoVisual();
     const delay = d.countryAuto === selected ? 1200 : 6500;
     const ok = await act('countryauto', selected, '', '已启用 ' + selected + ' 自动选择', delay);
     if (!ok && root.contains(countryBtn)) { visualMode = oldMode; visualCountry = oldCountry; syncAutoVisual(); }
    }, 'ch-secondary');
    const globalCard = el('ch-auto-card' + (globalActive ? ' on' : ''),
     el('ch-auto-info', globalDot, el('', mk('b', '', '自动选择最快节点'), span('ch-sub', '在全部 ' + allNodes.length + ' 个节点中测速'))),
     el('ch-auto-controls', globalBtn)
    );
    const countryCard = el('ch-auto-card' + (countryActive ? ' on' : ''),
     el('ch-auto-info', countryDot, el('', mk('b', '', '按国家自动选择'), span('ch-sub', '选择国家后，下方只显示该国节点'))),
     el('ch-auto-controls', countrySel, countryBtn)
    );
    function syncAutoVisual() {
     const g = visualMode === 'Auto', c = visualMode === 'CountryAuto';
     globalCard.classList.toggle('on', g);
     countryCard.classList.toggle('on', c);
     globalDot.className = 'ch-dot ' + (g ? 'ok' : 'off');
     countryDot.className = 'ch-dot ' + (c ? 'ok' : 'off');
     globalBtn.textContent = g ? '使用中' : '启用';
     globalBtn.disabled = g || !allNodes.length;
     globalBtn.className = g ? 'ch-primary' : 'ch-secondary';
     const selected = countrySel.value;
     const same = c && visualCountry === selected && !!selected;
     countryBtn.textContent = !selected ? '选择国家' : same ? '使用中' : c ? '切换' : '启用';
     countryBtn.disabled = !selected || same || !allNodes.length;
     countryBtn.className = same ? 'ch-primary' : 'ch-secondary';
    }
    countrySel.addEventListener('change', () => { syncAutoVisual(); drawNodes(); });
    const autoCards = el('ch-auto-grid', globalCard, countryCard);
    syncAutoVisual();
    drawNodes();
    add(wideWith('节点与测速', nodeDesc, speedBtn,
     el('ch-row', el('ch-row-main', el('ch-label', '当前节点'), currentNodeSub), currentNodeStatus),
     autoCards,
     scopeInfo,
     el('ch-search', ico('search'), search),
     nodes
    ));

    const stableState = d.stable || {};
    const staticInfo = staticAvailable() ? d.static : null;
    const staticUi = staticSummary();
    const stableNodeList = allNodes.slice();
    STABLE_DEFS.forEach(def => {
     const cur = stableState[def.key] && stableState[def.key].node;
     if (cur && !(staticInfo && cur === staticInfo.name) && !stableNodeList.some(n => n.name === cur)) stableNodeList.unshift({ name: cur, alive: false, delay: 0 });
    });
    stableNodeList.sort((a, b) => (a.alive === false ? 1 : 0) - (b.alive === false ? 1 : 0) || (a.delay || 99999) - (b.delay || 99999));
    const stableNodeOptions = [];
    if (staticInfo) {
     let stateText = '等待载入';
     if (staticInfo.loaded) stateText = !staticInfo.checked ? '未测速' : staticInfo.ok ? (staticInfo.delay ? '在线 · ' + staticInfo.delay + ' ms' : '在线') : '当前不可用';
     stableNodeOptions.push([staticInfo.name, staticLabel() + ' · ' + stateText]);
    }
    stableNodeList.forEach(n => stableNodeOptions.push([n.name, formatNodeName(n.name) + (n.alive === false ? ' · 离线' : n.delay ? ' · ' + n.delay + ' ms' : ' · 未测速')]));
    if (!stableNodeOptions.length) stableNodeOptions.push(['', '暂无可用节点']);
    const staticCard = staticInfo ? el('ch-auto-card' + (staticUi.services.length ? ' on' : ''),
     el('ch-auto-info', dot(staticUi.state), el('', mk('b', '', staticLabel()),
      span('ch-sub', staticUi.text + ' · ' + (staticUi.services.length ? '供 ' + staticUi.services.join('、') + ' 使用' : '当前没有服务使用它'))
     )),
     el('ch-auto-controls', status(staticUi.services.length ? '已分配 ' + staticUi.services.length + ' 项' : '未分配', staticUi.services.length ? staticUi.state : 'off'))
    ) : null;
    const rowState = (enabled, node) => {
     if (!enabled || !node) return 'off';
     if (staticInfo && node === staticInfo.name) return staticInfo.loaded ? (staticInfo.checked ? (staticInfo.ok ? 'ok' : 'err') : 'warn') : 'warn';
     return 'ok';
    };
    const hasStableChoices = stableNodeList.length > 0 || !!staticInfo;
    const stableRows = !hasStableChoices ? [] : STABLE_DEFS.map(def => {
     const cur = stableState[def.key] || { enabled: false, node: '', now: '' };
     let savedEnabled = !!cur.enabled && !!cur.node;
     let savedNode = cur.node || (stableNodeList[0] && stableNodeList[0].name) || staticNodeValue() || '';
     const sel = select(stableNodeOptions.map(x => x.slice()));
     sel.value = savedNode;
     sel.disabled = !savedNode;
     sel.style.maxWidth = '280px';
     sel.setAttribute('aria-label', def.label + ' 固定节点');
     const box = document.createElement('input');
     box.type = 'checkbox';
     box.checked = savedEnabled;
     box.disabled = !savedNode;
     box.setAttribute('aria-label', def.label + ' 固定节点开关');
     const rowDot = dot(rowState(savedEnabled, savedNode));
     const row = el('ch-auto-card ch-stable-row' + (savedEnabled ? ' on' : ''),
      el('ch-auto-info', rowDot, el('', mk('b', '', def.label),
       span('ch-sub', def.desc + ' · ' + (savedEnabled ? ('当前实际节点 ' + formatNodeName(cur.now || '等待测速')) : '关闭时跟随默认分流'))
      )),
      el('ch-auto-controls', sel, mk('label', 'ch-check', box))
     );
     row.dataset.stable = def.key;
     const applyVisual = (enabled, node) => {
      box.checked = enabled;
      sel.value = node;
      row.classList.toggle('on', enabled);
      rowDot.className = 'ch-dot ' + rowState(enabled, node);
      box.disabled = !node;
      sel.disabled = !node;
     };
     const persist = async (nextEnabled, nextNode, message) => {
      box.classList.add('ch-loading');
      sel.classList.add('ch-loading');
      box.disabled = true;
      sel.disabled = true;
      const res = await act('stable', def.key, JSON.stringify({ enabled: nextEnabled, node: nextNode }), message, 3500);
      box.classList.remove('ch-loading');
      sel.classList.remove('ch-loading');
      if (res) {
       savedEnabled = nextEnabled;
       savedNode = nextNode;
      }
      applyVisual(savedEnabled, savedNode);
     };
     box.addEventListener('change', () => {
      activeControl = box;
      const next = box.checked;
      const node = sel.value;
      applyVisual(next, node);
      persist(next, node, next ? (def.label + ' 固定节点已开启') : (def.label + ' 已恢复默认分流'));
     });
     sel.addEventListener('change', () => {
      activeControl = sel;
      const node = sel.value;
      const next = savedEnabled && !!node;
      applyVisual(next, node);
      persist(next, node, def.label + ' 固定节点已保存');
     });
     return row;
    });
    const stableNote = 'OpenAI、Claude、Google 与 Gemini 使用独立规则组。' + (staticInfo ? '“' + staticLabel() + '”走专用 SOCKS5，不参与全局自动选速、按国家自动选择或 DNS；点击“重新测速”可刷新其状态。' : '');
    add(wide('服务固定节点', '每个服务可独立选择固定节点；关闭某服务只影响该服务。',
     el('ch-stable-list', staticCard, ...stableRows),
     hasStableChoices ? note(stableNote) : empty('暂无可用节点', '导入订阅后即可为每个服务选择固定节点。')
    ));

    const inf = d.info || {};
    const total = Number(inf.Total || inf.total || 0);
    const used = Number(inf.Upload || inf.upload || 0) + Number(inf.Download || inf.download || 0);
    const remain = Math.max(0, total - used);
    const percent = total ? Math.max(0, Math.min(100, used / total * 100)) : 0;
    const updateBtn = button('更新订阅和规则', () => act('update', '', '', '更新任务已开始，规则库会自动刷新', 5000), 'ch-secondary');
    updateBtn.prepend(ico('refresh'));
    const usage = el('ch-bars');
    const fill = el('');
    fill.style.width = percent + '%';
    usage.appendChild(fill);
    const url = input('password', '粘贴 HTTPS 订阅地址');
    add(wideWith('订阅与更新', allNodes.length ? '当前订阅地址已隐藏，更换时仅接受兼容的 Clash YAML 订阅' : '首次使用请导入兼容 Clash YAML 的 HTTPS 订阅地址', updateBtn,
     total ? el('ch-usage', usage, mk('b', '', Math.round(percent) + '% 已用')) : null,
     el('ch-stat-grid',
      el('ch-stat', span('', '剩余流量'), mk('b', '', total ? (remain / 1073741824).toFixed(2) + ' GB' : '—')),
      el('ch-stat', span('', '到期时间'), mk('b', '', fmtDateOnly(inf.Expire)))
     ),
     total ? note('总流量 ' + (total / 1073741824).toFixed(2) + ' GB，每 24 小时自动更新订阅与规则。') : note('服务商未返回流量信息，仍会每 24 小时更新订阅与规则。'),
     el('ch-form-grid', el('ch-span-2', field('订阅地址', url, '仅支持 HTTPS，校验失败时继续使用旧订阅'))),
     el('ch-form-actions', button(allNodes.length ? '更换订阅' : '保存订阅', () => {
      const value = url.value.trim();
      if (!value) { show('请输入 HTTPS 订阅地址', 'warn'); return false; }
      if (askConfirm('验证并替换当前订阅？')) return act('subscription', value, '', '新订阅已提交验证，完成后自动替换', 12000);
     }, 'ch-danger'))
    ));
   } else if (page === 3) {
    const rules = (Array.isArray(d.customRules) ? d.customRules : []).map(r => ({ kind: r.kind, value: r.value, action: r.action }));
    const countChip = span('ch-chip', rules.length + ' 条');
    const dirtyChip = status('当前已生效', 'ok');
    const whiteIn = textarea('每行一个域名', d.white, 3);
    const blackIn = textarea('每行一个域名', d.black, 3);
    const kindSel = select(Object.keys(ruleKindLabels).map(k => [k, ruleKindLabels[k]]));
    const valueIn = input('text', '例如 google.com 或 8.8.8.8/32');
    const actionSel = select(Object.keys(ruleActionLabels).map(k => [k, ruleActionLabels[k]]));
    const list = el('ch-custom-list');
    const drawRules = () => {
     countChip.textContent = rules.length + ' 条';
     replaceKids(list);
     if (!rules.length) { list.appendChild(note('还没有自定义规则。添加后会按从上到下的顺序优先匹配。')); return; }
     rules.forEach((r, i) => {
      const up = button('↑', () => {
       if (i === 0) return;
       const next = rules.slice();
       [next[i - 1], next[i]] = [next[i], next[i - 1]];
       return saveRules(next, '规则顺序已调整并生效');
      }, 'ch-ghost ch-mini');
      up.disabled = i === 0;
      up.title = '上移';
      const down = button('↓', () => {
       if (i === rules.length - 1) return;
       const next = rules.slice();
       [next[i], next[i + 1]] = [next[i + 1], next[i]];
       return saveRules(next, '规则顺序已调整并生效');
      }, 'ch-ghost ch-mini');
      down.disabled = i === rules.length - 1;
      down.title = '下移';
      const del = button('删除', () => {
       if (!askConfirm('删除这条规则？')) return;
       const next = rules.slice();
       next.splice(i, 1);
       return saveRules(next, '规则已删除并生效');
      }, 'ch-danger ch-mini');
      list.appendChild(el('ch-custom-rule',
       span('ch-rule-index', String(i + 1).padStart(2, '0')),
       el('ch-rule-main', el('ch-label', r.value), el('ch-sub', ruleKindLabels[r.kind] || r.kind)),
       span('ch-chip', ruleActionLabels[r.action] || r.action),
       el('ch-rule-actions', up, down, del)
      ));
     });
    };
    const saveRules = async (next, message) => {
     const old = rules.slice();
     rules.splice(0, rules.length, ...next);
     drawRules();
     const ok = await act('policy', d.mode, JSON.stringify({ ads: d.ads, adsForeign: d.adsForeign, white: whiteIn.value, black: blackIn.value, direct: d.direct, rules: next }), message, 4500);
     if (!ok) { rules.splice(0, rules.length, ...old); drawRules(); syncListDirty(); }
     else hideSaveDock();
    };
    drawRules();
    const addRule = button('添加规则', () => {
     if (rules.length >= 100) { show('规则数量不能超过 100 条', 'err'); return false; }
     const kind = kindSel.value, action = actionSel.value;
     const value = normalizeRuleValue(kind, valueIn.value);
     if (!value) { show(kind === 'ip-cidr' ? '请输入有效的 IPv4 地址或网段' : '请输入有效的域名，不含协议、路径或星号', 'err'); return false; }
     if (rules.some(r => r.kind === kind && r.value === value)) { show('这条规则已经存在', 'warn'); return false; }
     const next = rules.concat([{ kind, value, action }]);
     valueIn.value = '';
     return saveRules(next, '规则已添加并生效');
    }, 'ch-primary');
    const saveListsAction = () => settings(d.mode, d.ads, d.adsForeign, whiteIn.value, blackIn.value, d.direct, rules);
    const isRulesDirty = () => whiteIn.value !== (d.white || '') || blackIn.value !== (d.black || '');
    const syncListDirty = () => {
     const dirty = isRulesDirty();
     setChip(dirtyChip, dirty ? '有未保存修改' : '当前已生效', dirty ? 'warn' : 'ok');
     if (dirty) showSaveDock(saveListsAction, '有未保存修改');
     else hideSaveDock();
    };
    whiteIn.addEventListener('input', syncListDirty);
    blackIn.addEventListener('input', syncListDirty);
    const saveLists = button('保存域名名单', saveListsAction, 'ch-primary');
    add(
     wideWith('分流规则', '自定义规则按从上到下的顺序优先匹配，域名名单在白名单/黑名单阶段生效', el('ch-switch-group', countChip, dirtyChip),
      el('ch-rule-form',
       field('规则类型', kindSel),
       field('匹配内容', valueIn),
       field('流量走向', actionSel),
       addRule
      ),
      note('支持域名后缀、完整域名、域名关键字和 IPv4 网段。单个 IP 会自动补全为 /32。'),
      list,
      el('ch-form-grid',
       field('白名单 · 优先直连', whiteIn, '每行一个域名，匹配其子域名'),
       field('黑名单 · 总是拦截', blackIn, '每行一个域名，匹配其子域名')
      ),
      el('ch-form-actions', saveLists),
      mk('details', 'ch-details',
       mk('summary', '', '查看匹配顺序'),
       el('ch-details-body',
        el('ch-rows',
         row('1 · 局域网与直连设备', '私有网段和设备直连始终绕过代理'),
         row('2 · 白名单与黑名单', '域名白名单优先直连，黑名单优先拦截'),
         row('3 · 自定义规则', '按本页从上到下的顺序匹配'),
         row('4 · 广告过滤与国内规则', '广告拦截，国内域名和 IP 直连'),
         row('5 · 默认走向', d.mode === 'all' ? '未命中流量全部走代理' : d.mode === 'direct' ? '未命中流量全部直连' : '未命中流量走当前节点')
        )
       )
      )
     )
    );
   } else if (page === 4) {
    const [adsWrap, check] = toggle('拦截国内广告与追踪域名', d.ads, 'anti-AD 规则库，拦截国内常见广告、统计和追踪域名');
    const [foreignWrap, foreignCheck] = toggle('拦截国外广告与追踪域名', d.adsForeign, 'OISD Small 规则库，补充拦截国外广告联盟、统计和追踪域名');
    const adCount = ((d.rules && d.rules.ads && d.rules.ads.count) || 0) + ((d.rules && d.rules['ads-global'] && d.rules['ads-global'].count) || 0);
    const dirtyChip = status('当前已生效', 'ok');
    const isFilterDirty = () => check.checked !== !!d.ads || foreignCheck.checked !== !!d.adsForeign;
    const saveFilterAction = () => settings(d.mode, check.checked, foreignCheck.checked);
    const syncFilterDirty = () => {
     const dirty = isFilterDirty();
     setChip(dirtyChip, dirty ? '有未保存修改' : '当前已生效', dirty ? 'warn' : 'ok');
     if (dirty) showSaveDock(saveFilterAction, '有未保存修改');
     else hideSaveDock();
    };
    check.addEventListener('change', syncFilterDirty);
    foreignCheck.addEventListener('change', syncFilterDirty);
    const saveFilter = button('保存过滤设置', saveFilterAction, 'ch-primary');
    const paused = !!d.adsPaused;
    const pauseInfo = el('ch-sub', paused ? ('临时暂停中，约 ' + Math.max(1, Math.ceil((d.adsPauseRemaining || 0) / 60)) + ' 分钟后自动恢复') : '暂停期间国内与国外广告规则都会临时停用，到期自动恢复');
    const pauseAction = paused
     ? button('立即恢复', () => act('adsResume', '', '', '广告过滤已恢复', 4500), 'ch-primary')
     : button('暂停 10 分钟', () => act('adsPause', '10', '', '广告过滤已暂停 10 分钟', 4500), 'ch-secondary');
    const pauseBox = el('ch-pause-banner',
     el('', mk('b', '', paused ? '广告过滤已临时暂停' : '需要临时放行登录或支付页面？'), pauseInfo),
     pauseAction
    );
    pauseRefresh = () => {
     if (!root.contains(pauseInfo)) return;
     pauseInfo.textContent = d.adsPaused
      ? '临时暂停中，约 ' + Math.max(1, Math.ceil((Number(d.adsPauseRemaining) || 0) / 60)) + ' 分钟后自动恢复'
      : '暂停期间国内与国外广告规则都会临时停用，到期自动恢复';
    };
    add(
     card('广告过滤', '分别控制国内与国外广告规则', dirtyChip,
      el('ch-stat-grid',
       el('ch-stat', span('', '本次服务命中'), mk('b', '', (d.hits || 0) + ' 次')),
       el('ch-stat', span('', '广告规则'), mk('b', '', adCount + ' 条'))
      ),
      pauseBox,
      adsWrap,
      foreignWrap,
      el('ch-form-actions', saveFilter),
      note('国内与国外规则可分别开关；暂停期间开关保持原设置，到期自动恢复。')
     ),
     card('规则库', '每 24 小时自动刷新，离线时使用本地规则',
      el('ch-rule-grid', ...[['ads', '国内广告规则'], ['ads-global', '国外广告规则'], ['cn-sites', '国内域名'], ['non-cn', '国外域名'], ['cn-ip', '国内 IP']].map(([k, t]) => {
       const o = (d.rules && d.rules[k]) || {};
       return el('ch-rule',
        el('ch-row-main', el('ch-label', t), el('ch-sub', o.updated ? '更新于 ' + fmtDate(o.updated) : '等待更新')),
        el('ch-rule-right', mk('b', '', String(o.count || 0)), span('', '条'))
       );
      })),
      el('ch-form-actions', (() => {
       const b = button('立即更新', () => act('update', '', '', '更新任务已开始，规则库会自动刷新', 5000), 'ch-secondary');
       b.prepend(ico('refresh'));
       return b;
      })())
     )
    );
   } else if (page === 5) {
    const direct = new Set(String(d.direct || '').split(/[\s,]+/).filter(Boolean));
    const adBypass = new Set(Array.isArray(d.adsBypass) ? d.adsBypass : []);
    const clients = Array.isArray(d.clients) ? d.clients : [];
    const lan = lanMeta();
    const fixedCount = clients.filter(x => x.fixed).length;
    const fixedValue = mk('b', '', fixedCount + ' 台');
    const dirtyChip = status('当前已生效', 'ok');
    const directValue = mk('b', '', direct.size + ' 台');
    const adValue = mk('b', '', adBypass.size + ' 台');
    const savedDirect = String(d.direct || '').split(/[\s,]+/).filter(Boolean).sort().join(',');
    const savedBypass = [...(Array.isArray(d.adsBypass) ? d.adsBypass : [])].sort().join(',');
    const hasPending = () => [...direct].sort().join(',') !== savedDirect || [...adBypass].sort().join(',') !== savedBypass;
    const saveDevicesAction = async () => {
     const result = await settings(d.mode, d.ads, d.adsForeign, d.white, d.black, [...direct].join(','), d.customRules, { adsBypass: [...adBypass] });
     if (result) hideSaveDock();
     return result;
    };
    const markDirty = () => {
     directValue.textContent = direct.size + ' 台';
     adValue.textContent = adBypass.size + ' 台';
     const dirty = hasPending();
     setChip(dirtyChip, dirty ? '有未保存修改' : '当前已生效', dirty ? 'warn' : 'ok');
     if (dirty) showSaveDock(saveDevicesAction, '有未保存修改');
     else hideSaveDock();
    };
    const applyFix = async (op, extra, text) => {
     if (hasPending()) {
      const saved = await saveDevicesAction();
      if (!saved) return false;
     }
     return act('fixip', op, extra, text, 900);
    };
    const tailOf = ip => (String(ip || '').match(/\.(\d{1,3})$/) || [])[1] || '';
    const POOL_MIN = lan.poolStart, POOL_MAX = lan.poolEnd;
    let closeOpenFix = null;
    const deviceRows = clients.map((x, idx) => {
     const isFixed = !!x.fixed;
     const fixedIp = x.fixedIp || '';
     const canEditFix = !!(x.mac && (isFixed ? x.fixedManaged : x.ip));
     const fixedLabel = fixedIp && fixedIp !== x.ip ? '已固定为 ' + fixedIp : '已固定 IP';
     const triggerId = 'ch-fix-trigger-' + idx;
     const editorId = 'ch-fix-editor-' + idx;
     let fixTag = null, editor = null, trigger = null;
     const buildEditor = () => {
      const tail = input('text', POOL_MIN + '-' + POOL_MAX, tailOf(isFixed ? fixedIp : x.ip));
      tail.className = 'ch-ip-tail';
      tail.inputMode = 'numeric';
      tail.maxLength = 3;
      tail.autocomplete = 'off';
      tail.title = '只需输入最后三位（' + POOL_MIN + '–' + POOL_MAX + '）';
      tail.setAttribute('aria-label', (x.name || x.ip) + ' 固定 IP 末三位');
      tail.addEventListener('input', () => { const v = tail.value.replace(/\D/g, '').slice(0, 3); if (v !== tail.value) tail.value = v; });
      const saveBtn = button('保存', async () => {
       const raw = tail.value.trim();
       if (!/^\d{1,3}$/.test(raw) || Number(raw) < POOL_MIN || Number(raw) > POOL_MAX) { show('末三位需在 ' + POOL_MIN + '–' + POOL_MAX + ' 之间', 'err'); tail.focus(); return false; }
       const ip = lan.prefix + String(Number(raw));
       if (isFixed && ip === fixedIp) { show('固定 IP 没有变化', 'warn'); return false; }
       const label = isFixed ? '已把 ' + (x.name || '该设备') + ' 固定为 ' : '已固定 ' + (x.name || '该设备') + ' 为 ';
       return applyFix('on', JSON.stringify({mac: x.mac, ip, name: x.name || ''}), label + ip + (ip !== x.ip ? '，重新联网后生效' : ''));
      }, 'ch-primary ch-mini');
      const cancelBtn = button('取消', () => closeEditor(true), 'ch-ghost ch-mini');
      const removeBtn = isFixed ? button('解除固定', () => applyFix('off', JSON.stringify({mac: x.mac}), '已解除 ' + (x.name || x.ip) + ' 的 IP 固定'), 'ch-fix-remove ch-mini') : null;
      const box = el('ch-fix-editor',
       el('ch-fix-edit', span('ch-fix-label', '固定为'), span('ch-ip-prefix', lan.prefix), tail),
       el('ch-fix-editor-actions', saveBtn, cancelBtn, removeBtn)
      );
      box.id = editorId;
      box.addEventListener('keydown', e => {
       if (e.key === 'Escape') { e.preventDefault(); closeEditor(true); }
       else if (e.key === 'Enter' && e.target === tail) { e.preventDefault(); saveBtn.click(); }
      });
      return box;
     };
     const closeEditor = (restoreFocus = false) => {
      if (!editor) return;
      editor.remove();
      editor = null;
      row.classList.remove('editing');
      if (trigger) trigger.setAttribute('aria-expanded', 'false');
      if (closeOpenFix === closeEditor) closeOpenFix = null;
      if (restoreFocus && trigger && trigger.isConnected) trigger.focus();
     };
     const [proxyWrap, proxyCheck] = toggle(el('ch-toggle-ico', ico('rocket')), !direct.has(x.ip));
     proxyCheck.setAttribute('aria-label', (x.name || x.ip) + ' 走代理');
     proxyWrap.title = '开启：走代理 · 关闭：直连';
     proxyCheck.addEventListener('change', () => { proxyCheck.checked ? direct.delete(x.ip) : direct.add(x.ip); markDirty(); });
     const [adWrap, adCheck] = toggle(el('ch-toggle-ico', ico('adblock')), !adBypass.has(x.ip));
     adCheck.setAttribute('aria-label', (x.name || x.ip) + ' 广告过滤');
     adWrap.title = '开启：过滤广告 · 关闭：不过滤广告';
     adCheck.addEventListener('change', () => { adCheck.checked ? adBypass.delete(x.ip) : adBypass.add(x.ip); markDirty(); });
     const totalTx = Math.max(0, Number(x.tx) || 0);
     const totalRx = Math.max(0, Number(x.rx) || 0);
     const proxyTx = Math.min(totalTx, Math.max(0, Number(x.proxyTx) || 0));
     const proxyRx = Math.min(totalRx, Math.max(0, Number(x.proxyRx) || 0));
     const deviceMeta = span('ch-device-meta', x.ip + ' · ' + (x.band || (isFixed ? '已固定 · 最近未连接' : '租约记录')));
     const traffic = x.band ? el('ch-traffic-grid',
       el('ch-traffic-box',
        mk('b', '', '直连'),
        span('ch-traffic-line ch-traffic-up', '↑ ' + bytes(totalRx - proxyRx)),
        span('ch-traffic-line ch-traffic-down', '↓ ' + bytes(totalTx - proxyTx))
       ),
       el('ch-traffic-box',
        mk('b', '', '代理'),
        span('ch-traffic-line ch-traffic-up', '↑ ' + bytes(proxyRx)),
        span('ch-traffic-line ch-traffic-down', '↓ ' + bytes(proxyTx))
       )
      ) : null;
     const row = el('ch-device',
      el('ch-device-ico', ico('devices')),
      el('ch-device-info',
       el('ch-device-name', el('ch-label', x.name || '设备'), fixTag),
       deviceMeta
      ),
      traffic,
      el('ch-device-toggles', el('ch-switch-group', proxyWrap, adWrap))
     );
     if (canEditFix) {
      trigger = button(isFixed ? fixedLabel + ' · 编辑' : '固定 IP', () => {
       if (editor) { closeEditor(true); return; }
       if (closeOpenFix) closeOpenFix(false);
       editor = buildEditor();
       row.classList.add('editing');
       row.appendChild(editor);
       trigger.setAttribute('aria-expanded', 'true');
       closeOpenFix = closeEditor;
       const tail = editor.querySelector('.ch-ip-tail');
       if (tail) { tail.focus(); if (tail.select) tail.select(); }
      }, 'ch-fix-trigger' + (isFixed ? ' ch-fix-fixed' : ''));
      trigger.id = triggerId;
      trigger.setAttribute('aria-expanded', 'false');
      trigger.setAttribute('aria-controls', editorId);
      trigger.title = isFixed ? '修改固定 IP 或解除固定' : '固定这台设备的内网 IP';
     }
     fixTag = trigger || (isFixed ? span('ch-chip off', fixedLabel) : null);
     if (fixTag) row.querySelector('.ch-device-name').appendChild(fixTag);
     return row;
    });
    add(wideWith('局域网设备', '流量按当前无线连接分为直连与代理；点设备名称旁的“固定 IP”设置地址末三位（' + POOL_MIN + '–' + POOL_MAX + '）；火箭图标控制代理，AD 图标控制广告过滤。', dirtyChip,
     el('ch-stat-grid ch-stat-grid-4',
      el('ch-stat', span('', '设备总数'), mk('b', '', clients.length + ' 台')),
      el('ch-stat', span('', '已固定 IP'), fixedValue),
      el('ch-stat', span('', '直连设备'), directValue),
      el('ch-stat', span('', '跳过广告过滤'), adValue)
     ),
     deviceRows.length ? el('', ...deviceRows) : note('暂无局域网设备记录。'),
     el('ch-form-actions', button('保存设备设置', saveDevicesAction, 'ch-primary'))
    ));
   } else if (page === 7) {
    const usb = d.usb || {};
    const lan = lanMeta();
    const [shareWrap, share] = toggle('局域网共享', usb.share, '开启后，局域网设备可用访客身份访问已挂载的 USB 磁盘。');
    const [writeWrap, write] = toggle('允许局域网写入', !!usb.write, '关闭时为只读。开启后局域网设备可以修改或删除共享文件。');
    write.disabled = !usb.share;
    const bindSwitch = (control, op) => {
     control.onchange = async () => {
      control.disabled = true;
      const labels = {
       usbShare: control.checked ? '局域网 USB 共享已开启' : '局域网 USB 共享已关闭',
       usbWrite: control.checked ? 'USB 共享已允许写入' : 'USB 共享已设为只读'
      };
      if (!await act(op, control.checked ? 'on' : 'off', '', labels[op] || '设置已更新')) control.checked = !control.checked;
      control.disabled = false;
     };
    };
    bindSwitch(share, 'usbShare');
    bindSwitch(write, 'usbWrite');
    const disks = Array.isArray(usb.disks) ? usb.disks : [];
    const size = value => value >= 1073741824 ? (value / 1073741824).toFixed(1) + ' GB' : Math.round(value / 1048576) + ' MB';
    const usbCard = card('USB 存储', '支持 exFAT、FAT32、NTFS、ext4；拔出前请先安全弹出所有分区',
     disks.length ? el('ch-rows', ...disks.map(disk => {
      const mounted = !!disk.format;
      const info = mounted ? disk.format + ' · 可用 ' + size(disk.free) + ' / ' + size(disk.size) : '未挂载 · ' + size(disk.size);
      const action = mounted ? 'eject' : 'mount';
      return row(disk.device, info, button(mounted ? '安全弹出' : '挂载', () => act('usbDisk', action + ':' + disk.device, '', mounted ? '分区已弹出' : '分区已挂载'), 'ch-secondary'));
     })) : note(usb.storageReady ? '等待插入 U 盘或移动硬盘' : '存储驱动待检查'),
     shareWrap,
     writeWrap,
     usb.share ? row('访客访问', 'smb://' + lan.ip + '/USB', status(usb.running ? '共享中' : '等待挂载', usb.running ? 'ok' : 'warn')) : null,
     el('ch-links', button('刷新设备', async () => {
      show('正在刷新 USB 设备…', 'busy');
      try { await reload(true); show('USB 设备状态已刷新', 'ok'); }
      catch (e) { show('刷新失败，请稍后重试', 'err'); }
     }, 'ch-ghost')));

    const backup = d.backup || {};
    const mountedDisks = disks.filter(x => x.format);
    const [autoBackupWrap, autoBackup] = toggle('插入 USB 盘时每日自动备份', backup.enabled !== false, '每天首次检测到 USB 磁盘时生成一份配置备份，保留最近 5 份');
    autoBackup.addEventListener('change', async () => {
     const want = autoBackup.checked;
     if (!await act('usbBackup', want ? 'on' : 'off', '', want ? '每日自动备份已开启' : '每日自动备份已关闭')) autoBackup.checked = !want;
    });
    const downloadBtn = button('导出配置备份', async () => {
     const res = await act('backup', 'download', '', '配置备份已生成', 300);
     if (res && res.data) {
      try {
       const bin = atob(res.data);
       const arr = new Uint8Array(bin.length);
       for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
       const blob = new Blob([arr], { type: 'application/gzip' });
       if (!window.URL || !URL.createObjectURL) throw new Error('blob unavailable');
       const url = URL.createObjectURL(blob);
       const a = document.createElement('a');
       a.href = url;
       a.download = res.filename || 'homehub-backup.tar.gz';
       document.body.appendChild(a);
       a.click();
       a.remove();
       setTimeout(() => URL.revokeObjectURL(url), 5000);
       show('配置备份已下载，请妥善保存', 'ok');
      } catch (e) { show('备份已生成，但浏览器无法自动下载', 'warn'); }
     }
    }, 'ch-primary');
    downloadBtn.prepend(ico('download'));
    const usbBackupBtn = button('立即备份到 USB', () => act('backup', 'usb', '', '配置已备份到 USB 磁盘', 1000), 'ch-secondary');
    usbBackupBtn.disabled = !mountedDisks.length;
    usbBackupBtn.title = mountedDisks.length ? '保存一份配置备份到已挂载的 USB 磁盘' : '请先插入并挂载 USB 磁盘';
    const snapshots = Array.isArray(d.snapshots) ? d.snapshots.slice() : [];
    const snapshotMax = Math.max(1, Number(d.snapshotMax) || 6);
    const createSnapshot = async () => {
     const res = await act('snapshot', 'create', '{}', '配置快照已创建', 0);
     if (res && res.id && !(Array.isArray(d.snapshots) ? d.snapshots : []).some(item => item && item.id === res.id)) {
      d.snapshots = [{ id: res.id, time: Math.floor(Date.now() / 1000), kind: 'manual', summary: '手动创建配置快照' }]
       .concat(Array.isArray(d.snapshots) ? d.snapshots : []).slice(0, snapshotMax);
      if (page === 7) paint();
     }
     return res;
    };
    const createSnapshotBtn = button('立即创建快照', createSnapshot, 'ch-secondary ch-mini');
    const snapshotList = snapshots.length
     ? el('ch-snapshot-list', ...snapshots.map(snap => {
      const when = fmtEpoch(snap && snap.time);
      const restoreBtn = button('恢复', () => {
       if (!askConfirm('恢复这份配置快照？当前状态会先自动保留一份快照，网络可能短暂中断。')) return false;
       return act('snapshot', 'restore', JSON.stringify({ id: snap.id }), '快照已恢复，正在重新加载服务', 1200);
      }, 'ch-secondary ch-mini');
      restoreBtn.setAttribute('aria-label', '恢复 ' + when + ' 的配置快照');
      const deleteBtn = button('删除', async () => {
       if (!askConfirm('删除这份配置快照？')) return false;
       const res = await act('snapshot', 'delete', JSON.stringify({ id: snap.id }), '快照已删除', 0);
       if (res) {
        d.snapshots = (Array.isArray(d.snapshots) ? d.snapshots : []).filter(item => item && item.id !== snap.id);
        if (page === 7) paint();
       }
       return res;
      }, 'ch-danger ch-mini');
      deleteBtn.setAttribute('aria-label', '删除 ' + when + ' 的配置快照');
      return el('ch-snapshot-row',
       el('ch-snapshot-main',
        mk('b', '', String(snap.summary || '配置快照')),
        span('ch-sub', when)
       ),
       el('ch-snapshot-actions', restoreBtn, deleteBtn)
      );
     }))
     : empty('暂无快照', '修改本机 Wi-Fi、中继或关键网络配置前会自动创建。');
    const snapshotSection = el('ch-snapshot-section',
     el('ch-snapshot-head',
      el('', mk('h4', 'ch-section-title', '配置快照'), span('ch-sub', '关键网络修改前自动保存，最多保留 ' + snapshotMax + ' 份；快照包含 Wi-Fi 与订阅等私密信息。')),
      createSnapshotBtn
     ),
     snapshotList
    );
    const backupCard = card('配置备份', '保存路由器配置、代理规则和面板设置，升级或重置后可还原',
     el('ch-stat-grid',
      el('ch-stat', span('', '上次备份'), mk('b', '', backup.last ? fmtEpoch(backup.last) : '—')),
      el('ch-stat', span('', '备份位置'), mk('b', '', backup.path || '—'))
     ),
     autoBackupWrap,
     el('ch-form-actions', downloadBtn, usbBackupBtn),
     note('备份包含 Wi-Fi 密码、订阅信息和节点凭据，请只保存在自己的安全位置。恢复时从左侧“OpenWrt 管理”进入“系统 → 备份与升级”。'),
     snapshotSection
    );
    add(usbCard, backupCard);
   } else if (page === 6) {
    const t = d.tailscale || {};
    const lan = lanMeta();
    const sys = sysMeta();
    const installed = t.installed !== false;
    const online = installed && !!t.online;
    const enabled = installed && (t.enabled !== undefined ? !!t.enabled : online);
    const stateLabel = !installed ? '未安装' : online ? '已连接' : (t.state === 'NeedsLogin' ? '等待登录' : enabled ? '连接中' : '已关闭');
    const stateTone = !installed ? 'err' : online ? 'ok' : (t.state === 'NeedsLogin' || enabled ? 'warn' : 'off');
    const routeOk = !!t.subnetApproved;
    const subnet = t.subnet || lan.subnet;
    const hostname = t.hostname || sys.hostname || 'HomeHub';
    const relayNames = { lax: '洛杉矶', sfo: '旧金山', tok: '东京', hkg: '香港', sin: '新加坡' };
    const [tsSwitchWrap, tsSwitch] = toggle('启用 Tailscale', enabled, '关闭后，外部设备无法通过 Tailscale 访问家里局域网');
    if (!installed) {
     tsSwitch.checked = false;
     tsSwitch.disabled = true;
    }
    tsSwitch.addEventListener('change', async () => {
     if (!installed) return;
     const want = tsSwitch.checked;
     tsSwitch.disabled = true;
     const saved = await act('tailscale', want ? 'up' : 'down', '', want ? 'Tailscale 已启用，正在连接' : 'Tailscale 已关闭', 3500);
     if (!saved) tsSwitch.checked = !want;
     tsSwitch.disabled = false;
    });
    const tsLink = mk('a', 'ch-btn ch-primary');
    tsLink.href = 'https://login.tailscale.com/admin/machines';
    tsLink.target = '_blank';
    tsLink.rel = 'noopener';
    tsLink.appendChild(ico('external'));
    tsLink.appendChild(document.createTextNode('打开 Tailscale 管理后台'));
    const loginLink = t.authUrl ? (() => {
     const a = mk('a', 'ch-btn ch-secondary');
     a.href = t.authUrl;
     a.target = '_blank';
     a.rel = 'noopener';
     a.appendChild(ico('external'));
     a.appendChild(document.createTextNode('完成登录授权'));
     return a;
    })() : null;
    const tailscaleCard = wideWith('Tailscale 内网穿透', '无需公网 IP，手机和电脑登录同一账号即可访问家里局域网',
     status(stateLabel, stateTone),
     tsSwitchWrap,
     installed ? [
      el('ch-stat-grid',
       el('ch-stat', span('', '路由器 Tailscale 地址'), mk('b', '', t.ip || '—')),
       el('ch-stat', span('', '已连接设备'), mk('b', '', (Number(t.peers) || 0) + ' 台')),
       el('ch-stat', span('', '局域网网段'), mk('b', '', subnet)),
       el('ch-stat', span('', '子网路由'), mk('b', '', routeOk ? '已生效' : '待批准'))
      ),
      el('ch-rows',
       row('设备名称', 'Tailscale 管理后台中的设备名', hostname),
       row('中继节点', online ? (relayNames[t.relay] || t.relay || '自动选择') : '—'),
       row('子网路由', routeOk ? '手机和电脑可访问 ' + subnet : '需要在 Tailscale 后台批准 ' + subnet, status(routeOk ? '已生效' : '待批准', routeOk ? 'ok' : 'warn'))
      ),
      el('ch-links', tsLink, loginLink),
      note('在外面使用时，在手机或电脑上打开 Tailscale 并登录同一账号，即可访问 http://' + lan.ip + ' 和家里局域网设备。首次使用需要在 Tailscale 后台批准 ' + subnet + ' 子网路由。')
     ] : empty('尚未安装 Tailscale', '请先在 OpenWrt 软件包中安装 Tailscale，再返回本页开启并完成登录。')
    );

    const notifyData = d.notify && typeof d.notify === 'object' ? d.notify : {};
    const notifyConfigured = !!notifyData.configured;
    const notifyEnabled = !!notifyData.enabled;
    const notifyProvider = notifyData.provider === 'bark' || notifyData.provider === 'ntfy' ? notifyData.provider : 'ntfy';
    const notifyAllowPrivate = !!notifyData.allowPrivate;
    const intOrDefault = (value, fallback, min, max) => {
     const n = Number(value);
     return Number.isInteger(n) && n >= min && n <= max ? n : fallback;
    };
    const notifyExpiry = intOrDefault(notifyData.expiryDays, 7, 1, 30);
    const notifyTraffic = intOrDefault(notifyData.trafficPercent, 90, 50, 99);
    const notifyOffline = intOrDefault(notifyData.offlineMinutes, 3, 1, 30);
    const [notifyWrap, notifySwitch] = toggle('启用通知提醒', notifyEnabled, '通过 Bark 或 ntfy 接收订阅到期、流量和断网提醒；默认关闭。');
    const providerSel = select([['ntfy', 'ntfy · 通用推送'], ['bark', 'Bark · iPhone 推送']]);
    providerSel.value = notifyProvider;
    providerSel.setAttribute('aria-label', '通知推送服务');
    const notifyUrl = input('password', '', '');
    notifyUrl.className = 'ch-notify-url';
    notifyUrl.setAttribute('autocomplete', 'new-password');
    notifyUrl.setAttribute('autocapitalize', 'off');
    notifyUrl.spellcheck = false;
    notifyUrl.setAttribute('aria-label', '通知地址');
    const syncNotifyUrlHint = () => {
     notifyUrl.placeholder = notifyConfigured
      ? '已配置，留空保持不变'
      : providerSel.value === 'bark' ? 'https://api.day.app/设备Key' : 'https://ntfy.sh/你的主题';
    };
    providerSel.addEventListener('change', syncNotifyUrlHint);
    syncNotifyUrlHint();
    const [allowPrivateWrap, allowPrivateBox] = toggle('允许局域网或私有地址', notifyAllowPrivate, '仅在自建通知服务使用 HTTPS 且位于局域网时开启。');
    const expiryInput = input('number', '', String(notifyExpiry));
    expiryInput.min = '1'; expiryInput.max = '30'; expiryInput.step = '1'; expiryInput.inputMode = 'numeric';
    expiryInput.setAttribute('aria-label', '订阅到期提醒天数');
    const trafficInput = input('number', '', String(notifyTraffic));
    trafficInput.min = '50'; trafficInput.max = '99'; trafficInput.step = '1'; trafficInput.inputMode = 'numeric';
    trafficInput.setAttribute('aria-label', '流量使用提醒百分比');
    const offlineInput = input('number', '', String(notifyOffline));
    offlineInput.min = '1'; offlineInput.max = '30'; offlineInput.step = '1'; offlineInput.inputMode = 'numeric';
    offlineInput.setAttribute('aria-label', '连续断网提醒分钟数');
    const notifyDirty = () => notifySwitch.checked !== notifyEnabled ||
     providerSel.value !== notifyProvider ||
     allowPrivateBox.checked !== notifyAllowPrivate ||
     notifyUrl.value.trim() !== '' ||
     expiryInput.value.trim() !== String(notifyExpiry) ||
     trafficInput.value.trim() !== String(notifyTraffic) ||
     offlineInput.value.trim() !== String(notifyOffline);
    const validateNotify = () => {
     const payload = {
      enabled: notifySwitch.checked,
      provider: providerSel.value,
      url: notifyUrl.value.trim(),
      allowPrivate: allowPrivateBox.checked,
      expiryDays: Number(expiryInput.value.trim()),
      trafficPercent: Number(trafficInput.value.trim()),
      offlineMinutes: Number(offlineInput.value.trim())
     };
     if (payload.enabled && !notifyConfigured && !payload.url) return { error: '启用通知前请填写通知地址' };
     if (!Number.isInteger(payload.expiryDays) || payload.expiryDays < 1 || payload.expiryDays > 30) return { error: '到期提醒天数需为 1 至 30' };
     if (!Number.isInteger(payload.trafficPercent) || payload.trafficPercent < 50 || payload.trafficPercent > 99) return { error: '流量提醒阈值需为 50% 至 99%' };
     if (!Number.isInteger(payload.offlineMinutes) || payload.offlineMinutes < 1 || payload.offlineMinutes > 30) return { error: '断网提醒时长需为 1 至 30 分钟' };
     return { payload };
    };
    const saveNotifyAction = async () => {
     const checked = validateNotify();
     if (checked.error) { show(checked.error, 'err'); return false; }
     const typedUrl = checked.payload.url;
     notifyUrl.value = '';
     const res = await act('notify', 'save', JSON.stringify(checked.payload), '通知设置已保存', 0);
     if (!res) {
      if (root.contains(notifyUrl)) {
       notifyUrl.value = typedUrl;
       syncNotifyDirty();
      }
      return false;
     }
     if (res) {
      d.notify = Object.assign({}, d.notify || {}, {
       enabled: checked.payload.enabled,
       configured: notifyConfigured || checked.payload.url !== '',
       provider: checked.payload.provider,
       allowPrivate: checked.payload.allowPrivate,
       expiryDays: checked.payload.expiryDays,
       trafficPercent: checked.payload.trafficPercent,
       offlineMinutes: checked.payload.offlineMinutes
      });
      hideSaveDock();
      if (page === 6) paint();
     }
     return res;
    };
    const testNotifyAction = async () => {
     const res = await act('notify', 'test', '', '测试通知已发送', 0);
     if (res) {
      d.notify = Object.assign({}, d.notify || {}, { lastTest: Math.floor(Date.now() / 1000), lastError: '' });
      if (page === 6) paint();
     }
     return res;
    };
    const clearNotifyAction = async () => {
     if (!askConfirm('清除通知地址并关闭通知提醒？')) return false;
     const res = await act('notify', 'clear', '', '通知地址已清除', 0);
     if (res) {
      d.notify = Object.assign({}, d.notify || {}, { enabled: false, configured: false, lastError: '' });
      hideSaveDock();
      if (page === 6) paint();
     }
     return res;
    };
    const syncNotifyDirty = () => {
     if (notifyDirty()) showSaveDock(saveNotifyAction, '有未保存修改');
     else hideSaveDock();
    };
    [notifySwitch, providerSel, allowPrivateBox, notifyUrl, expiryInput, trafficInput, offlineInput].forEach(control => {
     control.addEventListener('change', syncNotifyDirty);
     if (control !== notifySwitch && control !== providerSel && control !== allowPrivateBox) control.addEventListener('input', syncNotifyDirty);
    });
    const notifyTestBtn = button('发送测试通知', testNotifyAction, 'ch-secondary');
    notifyTestBtn.disabled = !notifyConfigured;
    const notifyClearBtn = button('清除通知地址', clearNotifyAction, 'ch-danger');
    notifyClearBtn.disabled = !notifyConfigured;
    const notifyTone = notifyEnabled ? (notifyConfigured ? 'ok' : 'warn') : (notifyConfigured ? 'warn' : 'off');
    const notifyLabel = notifyEnabled ? (notifyConfigured ? '已启用' : '待填写地址') : (notifyConfigured ? '已配置 · 已关闭' : '未设置');
    const notifyError = notifyData.lastError ? maskUrls(notifyData.lastError) : '';
    const notifyHistory = (notifyData.lastTest || notifyError) ? [
     notifyData.lastTest ? row('上次测试', '检查通知地址是否可用', status(notifyError ? '发送失败' : '发送成功', notifyError ? 'err' : 'ok')) : null,
     notifyError ? note('最近通知错误：' + notifyError) : null
    ] : null;
    const notifyCard = wideWith('通知提醒', '订阅到期、流量阈值与连续断网时通过 Bark 或 ntfy 发送提醒', status(notifyLabel, notifyTone),
     notifyWrap,
     el('ch-form-grid',
      field('推送服务', providerSel, 'Bark 适合 iPhone；ntfy 支持自建 HTTPS 服务'),
      el('ch-span-2', field('通知地址', notifyUrl, notifyConfigured ? '地址已配置，留空保持不变；不会在面板回显。' : '仅支持 HTTPS，地址可能包含推送密钥。'))
     ),
     el('ch-notify-numbers',
      field('订阅到期提醒（天）', expiryInput, '提前 1–30 天提醒'),
      field('流量使用提醒（%）', trafficInput, '达到 50%–99% 时提醒'),
      field('连续断网提醒（分钟）', offlineInput, '持续 1–30 分钟时提醒')
     ),
     allowPrivateWrap,
     el('ch-form-actions',
      button('保存通知设置', saveNotifyAction, 'ch-primary'),
      notifyTestBtn,
      notifyClearBtn
     ),
     notifyHistory,
     note('通知地址单独保存在受保护的系统文件中，不会写入运行事件或页面状态；发送失败只显示脱敏原因。')
    );
    add(tailscaleCard, notifyCard);
   } else {
    add(empty('页面暂不可用', '请刷新后重试。'));
   }
  }

  paint();
  updateGuard();
  show('');
  reload(false).catch(() => {});
  const timer = setInterval(() => {
   if (!root.isConnected) {
    clearInterval(timer);
    if (guardTimer) { clearInterval(guardTimer); guardTimer = null; }
    return;
   }
   if (!document.hidden && (!busy || guardPending())) {
    updateGuard();
    reload(false).catch(() => show('连接中断，恢复后请刷新页面'));
   }
  }, 5000);
  return root;
 }
});
