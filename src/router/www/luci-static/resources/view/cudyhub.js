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
#ch{--ch-bg:#f5f5f5;--ch-surface:#ffffff;--ch-surface-2:#fafafa;--ch-surface-3:#f0f0f0;--ch-text:#111111;--ch-text-2:#3d3d3d;--ch-muted:#737373;--ch-line:#111111;--ch-line-soft:#dedede;--ch-line-strong:#adadad;--ch-ok:#1f9d55;--ch-warn:#d9a300;--ch-err:#d14343;--ch-radius:12px;color-scheme:light;min-height:100vh;color:var(--ch-text);background:var(--ch-bg);font:14px/1.55 -apple-system,BlinkMacSystemFont,"SF Pro Text","PingFang SC","Microsoft YaHei",sans-serif;-webkit-font-smoothing:antialiased}
:root[data-darkmode="true"] #ch{--ch-bg:#f5f5f5;--ch-surface:#ffffff;--ch-surface-2:#fafafa;--ch-surface-3:#f0f0f0;--ch-text:#111111;--ch-text-2:#3d3d3d;--ch-muted:#737373;--ch-line:#111111;--ch-line-soft:#dedede;--ch-line-strong:#adadad;--ch-ok:#1f9d55;--ch-warn:#d9a300;--ch-err:#d14343;color-scheme:light}
#ch *{box-sizing:border-box;letter-spacing:normal;text-shadow:none}
#ch button,#ch a,#ch input,#ch textarea,#ch select{font-family:inherit}
#ch .ch-progress{position:fixed;left:0;right:0;top:0;height:3px;z-index:10001;background:transparent;opacity:0;pointer-events:none;overflow:hidden;transition:opacity .12s ease}
#ch .ch-progress.on{opacity:1}
#ch .ch-progress:after{content:"";display:block;width:36%;height:100%;background:var(--ch-text);animation:ch-progress 1.05s ease-in-out infinite}
#ch .ch-shell{max-width:1500px;margin:0 auto;padding:22px;display:grid;grid-template-columns:232px minmax(0,1fr);gap:20px;align-items:start}
#ch .ch-side{position:sticky;top:22px;height:calc(100vh - 44px);min-height:0;min-width:0;padding:18px;border-radius:var(--ch-radius);color:var(--ch-text);background:var(--ch-surface);border:1px solid var(--ch-line);box-shadow:none;display:flex;flex-direction:column;gap:16px;overflow-y:auto;scrollbar-width:none}
#ch .ch-side::-webkit-scrollbar{display:none}
#ch .ch-brand{display:flex;align-items:center;gap:11px;padding:1px 0 0;flex:none}
#ch .ch-logo{width:38px;height:38px;border-radius:8px;background:var(--ch-surface);border:1px solid var(--ch-line);display:grid;place-items:center;color:var(--ch-text);flex:none}
#ch .ch-logo svg{width:19px;height:19px}
#ch .ch-brand b{display:block;font-size:16px;font-weight:700;color:var(--ch-text);line-height:1.25}
#ch .ch-brand span{display:block;font-size:10.5px;color:var(--ch-muted);margin-top:2px}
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
#ch .ch-side-metrics{display:grid;grid-template-columns:1fr 1fr;gap:8px}
#ch .ch-side-metrics>div{background:var(--ch-surface);border:1px solid var(--ch-line-soft);border-radius:8px;padding:9px 10px}
#ch .ch-side-metrics span{display:block;font-size:10px;color:var(--ch-muted)}
#ch .ch-side-metrics b{display:block;font-size:13px;color:var(--ch-text);margin-top:2px;font-variant-numeric:tabular-nums}
#ch .ch-side-links{display:flex;gap:8px}
#ch .ch-side-links a{flex:1;display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:34px;padding:7px 8px;border-radius:8px;background:var(--ch-surface);border:1px solid var(--ch-line);color:var(--ch-text);text-decoration:none;font-size:12px;font-weight:550}
#ch .ch-side-links a:hover{background:var(--ch-text);color:#ffffff;text-decoration:none}
#ch .ch-side-links svg{width:14px;height:14px}
#ch .ch-main{min-width:0;display:flex;flex-direction:column;gap:16px;padding-bottom:28px}
#ch .ch-topbar{display:flex;align-items:flex-end;justify-content:space-between;gap:16px;padding:2px 2px 0}
#ch .ch-title h1{font-size:24px;line-height:1.25;font-weight:700;margin:0;color:var(--ch-text);letter-spacing:-.3px}
#ch .ch-title p{font-size:13px;color:var(--ch-muted);margin:5px 0 0}
#ch .ch-top-actions{display:flex;align-items:center;gap:8px;flex:none}
#ch .ch-status-pill{display:inline-flex;align-items:center;gap:8px;min-height:36px;padding:7px 11px;border-radius:999px;background:var(--ch-surface);border:1px solid var(--ch-line);color:var(--ch-text);font-size:12px;font-weight:600;white-space:nowrap}
#ch .ch-hero{position:relative;display:grid;grid-template-columns:minmax(0,1.15fr) minmax(320px,.85fr);gap:20px;padding:20px 22px;border-radius:var(--ch-radius);color:var(--ch-text);background:var(--ch-surface);border:1px solid var(--ch-line);box-shadow:none}
#ch .ch-hero[hidden]{display:none}
#ch .ch-hero-left{display:flex;flex-direction:column;justify-content:center;min-width:0}
#ch .ch-eyebrow{display:inline-flex;align-items:center;gap:7px;font-size:10px;font-weight:650;letter-spacing:1px;text-transform:uppercase;color:var(--ch-muted)}
#ch .ch-eyebrow svg{width:13px;height:13px}
#ch .ch-hero h2{font-size:25px;line-height:1.25;margin:8px 0 7px;font-weight:700;color:var(--ch-text);overflow-wrap:anywhere}
#ch .ch-hero-sub{font-size:12.5px;color:var(--ch-muted);display:flex;align-items:center;gap:8px;flex-wrap:wrap}
#ch .ch-hero-sub .ch-sep{width:3px;height:3px;border-radius:50%;background:#111111}
#ch .ch-metrics{display:grid;grid-template-columns:1fr 1fr;gap:8px;align-content:center}
#ch .ch-metric{padding:10px 12px;border-radius:8px;background:var(--ch-surface);border:1px solid var(--ch-line-soft)}
#ch .ch-metric-label{display:flex;align-items:center;gap:6px;font-size:11px;color:var(--ch-muted)}
#ch .ch-metric-label svg{width:13px;height:13px;flex:none}
#ch .ch-metric b{display:block;font-size:16px;line-height:1.2;margin-top:5px;color:var(--ch-text);font-variant-numeric:tabular-nums;font-weight:650}
#ch .ch-content{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;align-items:start}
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
#ch button:focus-visible,#ch a.ch-btn:focus-visible,#ch a.ch-tool:focus-visible,#ch .ch-nav button:focus-visible,#ch .ch-details summary:focus-visible{outline:2px solid var(--ch-line);outline-offset:2px}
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
#ch .ch-tools{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin-top:7px}
#ch a.ch-tool{display:flex;align-items:center;justify-content:flex-start;gap:11px;min-height:60px;padding:11px 12px;border-radius:8px;background:var(--ch-surface);color:var(--ch-text);border:1px solid var(--ch-line-soft);text-align:left;text-decoration:none;transition:background .12s ease,border-color .12s ease}
#ch a.ch-tool:hover{background:var(--ch-surface-2);border-color:var(--ch-line);text-decoration:none}
#ch a.ch-tool:active{transform:scale(.99);background:var(--ch-surface-3)}
#ch .ch-tool-ico{width:32px;height:32px;border-radius:6px;display:grid;place-items:center;background:var(--ch-surface);border:1px solid var(--ch-line);color:var(--ch-text);flex:none}
#ch .ch-tool-ico svg{width:16px;height:16px}
#ch a.ch-tool-main .ch-tool-ico{background:var(--ch-text);color:#ffffff;border-color:var(--ch-line)}
#ch .ch-tool-text{min-width:0}
#ch .ch-tool-text b{display:block;font-size:13px;font-weight:650;line-height:1.3;color:var(--ch-text)}
#ch .ch-tool-text span{display:block;font-size:11px;color:var(--ch-muted);margin-top:2px;line-height:1.35}
#ch .ch-mem-head{display:flex;align-items:baseline;justify-content:space-between;gap:12px;margin-top:8px}
#ch .ch-mem-val{font-size:15px;font-weight:700;color:var(--ch-text);font-variant-numeric:tabular-nums}
#ch .ch-bars{height:6px;background:#e8e8e8;border-radius:999px;overflow:hidden;margin:9px 0 14px}
#ch .ch-bars>div{height:100%;border-radius:inherit;background:var(--ch-text)}
#ch .ch-stat-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-top:8px}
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
#ch .ch-form-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin-top:4px}
#ch .ch-form-grid .ch-field{margin-top:8px}
#ch .ch-form-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:14px}
#ch .ch-details{margin-top:5px;border:1px solid var(--ch-line-soft);border-radius:8px;background:var(--ch-surface);padding:0 13px}
#ch .ch-details summary{list-style:none;cursor:pointer;display:flex;align-items:center;justify-content:space-between;margin:0 -13px;padding:12px 13px;border-radius:8px;font-size:13px;font-weight:600;color:var(--ch-text);transition:background .12s ease}
#ch .ch-details summary:hover{background:var(--ch-surface-2)}
#ch .ch-details summary:active{background:var(--ch-surface-3)}
#ch .ch-details summary::-webkit-details-marker{display:none}
#ch .ch-details summary:after{content:"";width:7px;height:7px;border-right:1.5px solid var(--ch-text);border-bottom:1.5px solid var(--ch-text);transform:rotate(45deg);transition:transform .15s ease;margin-right:2px;flex:none}
#ch .ch-details[open] summary:after{transform:rotate(-135deg)}
#ch .ch-details-body{padding:12px 0 13px;border-top:1px solid var(--ch-line-soft);margin:0 0;border-radius:0 0 8px 8px}
#ch .ch-mode-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-top:6px}
#ch button.ch-mode{display:flex;flex-direction:column;align-items:flex-start;justify-content:center;min-height:74px;padding:12px 13px;border-radius:8px;border:1px solid var(--ch-line-soft);background:var(--ch-surface);color:var(--ch-text);text-align:left;white-space:normal;box-shadow:none}
#ch button.ch-mode:hover{border-color:var(--ch-line);background:var(--ch-surface-2);color:var(--ch-text);filter:none}
#ch button.ch-mode.on{border-color:var(--ch-line);background:var(--ch-text);color:#ffffff}
#ch button.ch-mode.on:hover{background:#2b2b2b;color:#ffffff}
#ch button.ch-mode b{font-size:13.5px;font-weight:650;line-height:1.3}
#ch button.ch-mode span{font-size:11px;color:var(--ch-muted);margin-top:3px;font-weight:400;line-height:1.4}
#ch button.ch-mode.on span{color:#c7c7c7}
#ch .ch-search{position:relative;margin:10px 0 12px}
#ch .ch-search>svg{position:absolute;left:12px;top:50%;transform:translateY(-50%);width:16px;height:16px;color:var(--ch-muted);pointer-events:none;z-index:1}
#ch .ch-search input{padding-left:36px!important}
#ch .ch-auto-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin:8px 0 12px}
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
#ch .ch-node-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;max-height:520px;overflow:auto;padding-right:2px}
#ch button.ch-node{display:flex;align-items:center;justify-content:space-between;gap:10px;width:100%;min-height:44px;padding:9px 11px;border-radius:8px;border:1px solid var(--ch-line-soft);background:var(--ch-surface);color:var(--ch-text);text-align:left;white-space:normal;box-shadow:none}
#ch button.ch-node:hover{border-color:var(--ch-line);background:var(--ch-surface-2);color:var(--ch-text);filter:none}
#ch button.ch-node.on{background:var(--ch-text);border-color:var(--ch-line);color:#ffffff}
#ch button.ch-node.on:hover{background:#2b2b2b;color:#ffffff}
#ch .ch-node-name{display:flex;align-items:center;gap:8px;min-width:0;font-size:12.5px;font-weight:600;overflow-wrap:anywhere}
#ch .ch-node-name>span:last-child,#ch .ch-sub{filter:grayscale(1)}
#ch .ch-node-dot{width:7px;height:7px}
#ch .ch-node-meta{font-size:11px;color:var(--ch-muted);white-space:nowrap;font-variant-numeric:tabular-nums;flex:none}
#ch button.ch-node.on .ch-node-meta{color:#c7c7c7}
#ch .ch-rule-form{display:grid;grid-template-columns:160px minmax(0,1fr) 140px auto;gap:10px;align-items:end;margin-top:10px}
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
#ch .ch-rule-grid{display:grid;grid-template-columns:1fr;gap:8px;margin-top:8px}
#ch .ch-rule{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:11px 12px;border-radius:8px;background:var(--ch-surface);border:1px solid var(--ch-line-soft)}
#ch .ch-rule-right{display:flex;align-items:baseline;gap:4px;flex:none}
#ch .ch-rule-right b{font-size:16px;color:var(--ch-text);font-variant-numeric:tabular-nums}
#ch .ch-rule-right span{font-size:11px;color:var(--ch-muted)}
#ch .ch-device{display:flex;align-items:center;gap:12px;padding:13px 0;border-bottom:1px solid var(--ch-line-soft);flex-wrap:wrap}
#ch .ch-device:last-of-type{border-bottom:0;padding-bottom:4px}
#ch .ch-device-ico{width:36px;height:36px;border-radius:9px;background:var(--ch-surface-2);border:1px solid var(--ch-line-soft);display:grid;place-items:center;color:var(--ch-text);flex:none}
#ch .ch-device-ico svg{width:17px;height:17px}
#ch .ch-device-info{min-width:0;flex:1 1 220px}
#ch .ch-device-name{display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-width:0}
#ch .ch-device-name .ch-chip{padding:1px 7px;font-size:10.5px;line-height:1.5;font-weight:600}
#ch .ch-device-name .ch-fix-trigger{min-height:24px;padding:2px 8px;border-radius:999px;border:1px solid var(--ch-line-soft);background:var(--ch-surface);color:var(--ch-text-2);font-size:11.5px;font-weight:600;line-height:1.25;gap:4px}
#ch .ch-device-name .ch-fix-trigger.ch-fix-fixed{background:var(--ch-surface-2);color:var(--ch-text-2);border-color:#cfcfcf}
#ch .ch-device-name .ch-fix-trigger:hover{background:var(--ch-surface-3);color:var(--ch-text);border-color:var(--ch-line-strong)}
#ch .ch-device-name .ch-fix-trigger[aria-expanded="true"]{background:var(--ch-surface-3);color:var(--ch-text);border-color:var(--ch-line-strong)}
#ch .ch-device-action{flex:none}
#ch .ch-device-action .ch-toggle-row{margin:0;padding:0;background:transparent;border:0}
#ch .ch-toast{position:fixed;right:24px;bottom:24px;z-index:10000;max-width:460px;min-width:220px;padding:12px 16px;border-radius:8px;background:var(--ch-text);color:#ffffff;border:1px solid var(--ch-text);box-shadow:0 8px 24px rgba(0,0,0,.16);font-size:13px;font-weight:550;line-height:1.45;cursor:pointer;animation:ch-in .16s ease}
#ch .ch-toast:before{content:"";display:inline-block;width:8px;height:8px;border-radius:50%;background:var(--ch-ok);margin-right:9px;vertical-align:1px}
#ch .ch-toast:after{content:"×";float:right;margin-left:14px;color:#a8a8a8;font-size:16px;line-height:1.1}
#ch .ch-toast[hidden]{display:none}
#ch .ch-toast.ch-busy:before{width:12px;height:12px;border:2px solid #ffffff;border-right-color:transparent;background:transparent;border-radius:50%;animation:ch-spin .7s linear infinite;vertical-align:-1px}
#ch .ch-toast.ch-warn:before{background:var(--ch-warn)}
#ch .ch-toast.ch-err:before{background:var(--ch-err)}
#ch .ch-chip.ch-dirty{border-color:var(--ch-line);background:var(--ch-text);color:#ffffff}
#ch .ch-diag-summary{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 12px;border:1px solid var(--ch-line-soft);border-radius:8px;margin-top:10px;background:var(--ch-surface)}
#ch .ch-diag-summary .ch-sub{margin-top:2px}
#ch .ch-diag-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-top:10px}
#ch .ch-diag-item{display:flex;align-items:flex-start;gap:9px;padding:10px 12px;border:1px solid var(--ch-line-soft);border-radius:8px;background:var(--ch-surface);min-width:0}
#ch .ch-diag-item .ch-dot{margin-top:5px}
#ch .ch-diag-item b{display:block;font-size:12.5px;font-weight:650;color:var(--ch-text);line-height:1.35}
#ch .ch-diag-item .ch-sub{margin-top:2px;font-size:11.5px}
#ch .ch-pause-banner{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:11px 12px;border:1px solid var(--ch-line);border-radius:8px;margin-top:10px;background:var(--ch-surface)}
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
@keyframes ch-in{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
@keyframes ch-page{from{opacity:.45;transform:translateY(3px)}to{opacity:1;transform:none}}
@keyframes ch-spin{to{transform:rotate(360deg)}}
@keyframes ch-progress{0%{transform:translateX(-110%)}100%{transform:translateX(300%)}}
@media(max-width:1020px){#ch .ch-hero{grid-template-columns:1fr}#ch .ch-metrics{grid-template-columns:repeat(4,minmax(0,1fr))}}
@media(max-width:880px){
#ch .ch-shell{grid-template-columns:1fr;padding:14px;gap:14px}
#ch .ch-side{position:relative;top:auto;height:auto;min-height:0;padding:14px;border-radius:10px;gap:11px;overflow:visible}
#ch .ch-side-status,#ch .ch-side-foot{display:none}
#ch .ch-nav{flex-direction:row;overflow:visible;gap:4px;padding-bottom:0}
#ch .ch-nav button{flex:1 1 0;width:auto;min-width:0;padding:9px 6px;border-radius:7px;justify-content:center;gap:0;font-size:13px}
#ch .ch-nav button svg{display:none}
#ch .ch-nav .ch-badge{display:none}
#ch .ch-content{grid-template-columns:1fr}
#ch .ch-tools{grid-template-columns:repeat(2,minmax(0,1fr))}
#ch .ch-auto-grid{grid-template-columns:1fr}
#ch .ch-node-grid{grid-template-columns:1fr}
#ch .ch-rule-form{grid-template-columns:1fr 1fr}
#ch .ch-rule-form>button{grid-column:1/-1}
}
@media(max-width:600px){
#ch .ch-nav{display:grid;grid-template-columns:repeat(4,minmax(0,1fr))}
#ch .ch-shell{padding:10px;gap:12px}
#ch .ch-topbar{align-items:flex-start;flex-direction:column;gap:10px}
#ch .ch-top-actions{width:100%;justify-content:space-between}
#ch .ch-hero{padding:17px}
#ch .ch-hero h2{font-size:21px}
#ch .ch-metrics{grid-template-columns:repeat(2,minmax(0,1fr))}
#ch .ch-card{padding:16px;border-radius:10px}
#ch .ch-mode-grid{grid-template-columns:1fr}
#ch .ch-form-grid{grid-template-columns:1fr}
#ch .ch-tools{grid-template-columns:1fr}
#ch .ch-auto-card{flex-wrap:wrap}
#ch .ch-auto-controls{width:calc(100% - 17px);margin-left:17px}
#ch .ch-auto-controls select{flex:1;max-width:none}
#ch .ch-diag-grid{grid-template-columns:1fr}
#ch .ch-device{flex-wrap:wrap}
#ch .ch-device-toggles{width:100%;justify-content:flex-start;margin-left:48px}
#ch .ch-fix-editor{flex-direction:column;align-items:stretch;gap:9px}
#ch .ch-fix-editor-actions{justify-content:flex-start}
#ch .ch-fix-editor .ch-fix-remove{margin-left:auto}
#ch .ch-rule-form{grid-template-columns:1fr}
#ch .ch-custom-rule{display:grid;grid-template-columns:auto minmax(0,1fr) auto;grid-template-areas:"idx main main" "idx chip actions";column-gap:10px;row-gap:9px;align-items:start;padding:12px}
#ch .ch-rule-index{grid-area:idx;width:auto;padding-top:1px}
#ch .ch-rule-main{grid-area:main}
#ch .ch-rule-main .ch-label{font-size:13px;line-height:1.45}
#ch .ch-custom-rule>.ch-chip{grid-area:chip;justify-self:start;align-self:center}
#ch .ch-rule-actions{grid-area:actions;justify-self:end;align-self:center;margin-left:0;gap:6px}
#ch .ch-toast{left:12px;right:12px;bottom:12px;max-width:none;min-width:0}
#ch .ch-row{align-items:flex-start}
}`;

const ICONS = {
 usb: ['M12 21V4M9 6l3-4 3 4M12 16l-6-4V9M12 14l6-4V7M17 5h2v2h-2z', 'M4.5 8a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0M10.5 20a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0'],
 home: ['M3 10.5 12 3l9 7.5', 'M5 9.5V21h14V9.5', 'M9 21v-7h6v7'],
 wifi: ['M5 12.55a11 11 0 0 1 14 0', 'M1.42 9a16 16 0 0 1 21.16 0', 'M8.53 16.11a6 6 0 0 1 6.95 0', 'M12 20h.01'],
 remote: ['M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71', 'M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71'],
 proxy: ['M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z', 'M9 12l2 2 4-4'],
 filter: ['M3 5h18', 'M6 12h12', 'M10 19h4'],
 rules: ['M4 6h6', 'M14 6h6', 'M10 4v4', 'M4 12h10', 'M18 12h2', 'M14 10v4', 'M4 18h4', 'M12 18h8', 'M8 16v4'],
 devices: ['M2 4h20v12H2z', 'M8 20h8', 'M12 16v4'],
 store: ['M3 9l1.5-5h15L21 9', 'M4 9v11h16V9', 'M9 20v-6h6v6'],
 package: ['m7.5 4.27 9 5.15', 'M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z', 'm3.3 7 8.7 5 8.7-5', 'M12 22V12'],
 download: ['M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4', 'm7 10 5 5 5-5', 'M12 15V3'],
 reboot: ['M21 12a9 9 0 1 1-3-6.7L21 8', 'M21 3v5h-5'],
 external: ['M15 3h6v6', 'M10 14 21 3', 'M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6'],
 arrowDown: ['M12 3v12', 'm7 10 5 5 5-5', 'M5 21h14'],
 arrowUp: ['M12 21V9', 'm7 14 5-5 5 5', 'M5 3h14'],
 temp: ['M14 14.76V3.5a2.5 2.5 0 0 0-5 0v11.26a4.5 4.5 0 1 0 5 0Z'],
 fan: ['M3 8h11a3 3 0 1 0-3-3', 'M3 12h15a3 3 0 1 1-3 3', 'M3 16h7a2.5 2.5 0 1 1-2.5 2.5'],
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
 chip.replaceChildren(dot(state), span('', label));
 return chip;
};
const row = (label, sub, right = null) => {
 const r = typeof right === 'string' ? span('ch-chip', right) : right;
 return el('ch-row', el('ch-row-main', el('ch-label', label), sub ? el('ch-sub', sub) : null), r);
};
const tool = (iconName, title, sub, path, main = false) => {
 const a = mk('a', 'ch-tool' + (main ? ' ch-tool-main' : ''));
 a.href = L.url('admin', ...path.split('/'));
 a.appendChild(el('ch-tool-ico', ico(iconName)));
 a.appendChild(el('ch-tool-text', mk('b', '', title), span('', sub)));
 return a;
};

const pageMeta = [
 { title: '运行概览', sub: '查看网络状态、分流服务与常用维护入口' },
 { title: '网络连接', sub: '管理有线 WAN、无线中继和路由器 Wi-Fi' },
 { title: '代理与节点', sub: '切换分流模式、选择节点并更新订阅' },
 { title: '分流规则', sub: '设置指定网站或 IP 的代理、直连与拦截' },
 { title: '广告过滤', sub: '管理拦截开关、自定义域名和规则库' },
 { title: '局域网设备', sub: '查看接入设备、固定内网 IP 并设置代理直连' },
 { title: '远程访问', sub: 'Tailscale 内网穿透与家里局域网访问' },
 { title: 'USB', sub: '手机联网与存储共享' }
];
const navItems = [['首页', 'home'], ['联网', 'wifi'], ['代理', 'proxy'], ['规则', 'rules'], ['过滤', 'filter'], ['设备', 'devices'], ['远程', 'remote'], ['USB', 'usb']];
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

return view.extend({
 handleSave: null,
 handleSaveApply: null,
 handleReset: null,
 load() { return statusCall(); },
 render(data) {
  let d = data, page = 0, prev = Date.now(), busy = false, rate = ['0 B/s', '0 B/s'], lastJob = d.job, pauseRefresh = null;
  const root = mk('div', '');
  root.id = 'ch';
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
  const sideTemp = mk('b', '', '—');
  const sideFan = mk('b', '', '—');
  const side = el('ch-side',
   el('ch-brand', el('ch-logo', ico('wifi')), el('', mk('b', '', 'HomeHub'), span('', 'TR3600 · OpenWrt 25.12'))),
   el('ch-side-status', el('ch-side-k', '当前网络'), sideState, sideAddr),
   nav,
   el('ch-side-foot',
    el('ch-side-metrics',
     el('', span('', '处理器温度'), sideTemp),
     el('', span('', '风扇档位'), sideFan)
    ),
    el('ch-side-links', link('原生 LuCI', 'status/overview', '', 'external'), link('退出', 'logout', '', 'logout'))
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

  const hero = el('ch-hero');
  const content = el('ch-content');
  const main = el('ch-main', topbar, hero, content);
  root.appendChild(el('ch-shell', side, main));
  root.appendChild(banner);

  const metric = (iconName, label, value) => el('ch-metric', el('ch-metric-label', ico(iconName), span('', label)), mk('b', '', value));
  const STATIC_LABEL = '🇺🇸 美国固定 ISP（Proxiware）';
  const staticAvailable = () => !!(d.static && d.static.available);
  const staticNodeValue = () => staticAvailable() ? d.static.name : '';
  const formatNodeName = name => staticAvailable() && name === d.static.name ? STATIC_LABEL : (name || '');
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
   if (!hero.hidden) {
    hero.replaceChildren(
     el('ch-hero-left',
      el('ch-eyebrow', ico('globe'), 'CUDY TR3600 · OPENWRT 25.12'),
      mk('h2', '', title),
      el('ch-hero-sub', span('', d.ip || '未获得地址'), span('ch-sep'), span('', '运行 ' + up))
     ),
     el('ch-metrics',
      metric('arrowDown', '局域网下载', rate[0]),
      metric('arrowUp', '局域网上传', rate[1]),
      metric('temp', '处理器温度', fmtTemp(d.temp)),
      metric('fan', '风扇档位', (d.fan === undefined || d.fan === null ? '—' : d.fan) + ' / 4')
     )
    );
   }
   const netState = d.online ? 'ok' : (d.wan || d.relay || d.usb?.up ? 'warn' : 'err');
   sideState.replaceChildren(dot(netState), span('', title));
   sideAddr.textContent = d.ip || '未获得地址';
   sideTemp.textContent = fmtTemp(d.temp);
   sideFan.textContent = (d.fan === undefined || d.fan === null ? '—' : d.fan) + ' / 4';
   topStatus.replaceChildren(dot(netState), span('', d.online ? '分流服务运行中' : '分流服务待检查'));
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
   d = s;
   top();
   if (s.job !== lastJob) {
    lastJob = s.job;
    if (!busy) show(s.job || '', s.job ? 'busy' : 'ok');
   }
   if (pauseRefresh) pauseRefresh();
   if (full || ((usbChanged || backupChanged) && [0, 1, 7].includes(page) && !content.contains(document.activeElement)) || (pauseChanged && page === 4 && !content.contains(document.activeElement))) paint();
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
    forget: '正在删除保存的网络…'
   })[op] || (fallback ? '正在处理：' + fallback + '…' : '正在处理…');
  }

  async function act(op, value = '', extra = '', text = '已保存', delay = 700) {
   if (busy) { show('正在处理上一个操作，请稍候…', 'busy'); return false; }
   busy = true;
   const control = activeControl;
   markControl(control, true);
   setBusy(true);
   const pending = pendingText(op, text);
   show(pending, 'busy');
   try {
    const r = await change(op, String(value), String(extra));
    if (r && r.error) { show(r.error, 'err'); return false; }
    if (delay > 0) await wait(delay);
    let confirmed = true;
    try { await reload(true); } catch (e) { confirmed = false; }
    show(confirmed ? text : text + '，状态确认稍后自动刷新', confirmed ? 'ok' : 'warn');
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
   nav.replaceChildren(...navItems.map(([label, iconName], i) => {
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
   renderNav();
   const meta = pageMeta[page] || pageMeta[0];
   h1.textContent = meta.title;
   p.textContent = meta.sub;
   hero.hidden = page !== 0;
   top();
   content.replaceChildren();
   if (animate) {
    content.classList.remove('ch-page-enter');
    void content.offsetWidth;
    content.classList.add('ch-page-enter');
   }
   const add = (...nodes) => content.append(...nodes.filter(Boolean));
   const picked = d.selected === 'Auto' ? '自动 · ' + (d.auto || '测速中') : d.selected === 'CountryAuto' ? '自动 · ' + (d.countryAuto || '国家') + (d.countryNow ? ' · ' + d.countryNow : '') : d.selected || '等待连接';

   if (page === 0) {
    const diag = d.diagnosis && Array.isArray(d.diagnosis.items) && d.diagnosis.items.length ? d.diagnosis : null;
    const stableState = d.stable || {};
    const stableOn = STABLE_DEFS.filter(def => stableState[def.key] && stableState[def.key].enabled);
    const stableHomeText = stableOn.length === STABLE_DEFS.length
     ? 'OpenAI、Claude、Google、Gemini 已开启'
     : stableOn.length ? ('已开启 ' + stableOn.map(def => def.label).join('、')) : '全部关闭，跟随默认节点';
    const staticUi = staticSummary();
    const staticHomeText = staticAvailable()
     ? staticUi.text + ' · ' + (staticUi.services.length ? '供 ' + staticUi.services.join('、') + ' 使用' : '当前没有服务使用它')
     : '未配置';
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
    add(
     diagCard,
     card('上网与代理', '当前连接方式与分流状态',
      el('ch-rows',
       row('上网方式', d.usb?.source === 'office_tmp' && !d.active ? '临时中继 · 重启后清除' : sourceLabel(d), button('切换', () => jump(1), 'ch-secondary')),
       row(modes[d.mode] || d.mode, d.mode === 'direct' ? '代理已停用，保留过滤' : picked, button('节点', () => jump(2), 'ch-secondary')),
       row('服务固定节点', stableHomeText, button('配置', () => jump(2), 'ch-secondary')),
       staticAvailable() ? row('固定 ISP 节点', staticHomeText, button('配置', () => jump(2), 'ch-secondary')) : null,
       row('分流规则', (d.customRules && d.customRules.length) ? d.customRules.length + ' 条自定义规则' : '未配置自定义规则', button('配置', () => jump(3), 'ch-secondary')),
       row('广告过滤', d.adsPaused ? '已临时暂停，到期自动恢复' : d.ads && d.adsForeign ? '国内与国外已开启' : d.ads ? '仅国内已开启' : d.adsForeign ? '仅国外已开启' : '已关闭', button('管理', () => jump(4), 'ch-secondary')),
       row('Tailscale 远程访问', d.tailscale && d.tailscale.online ? (d.tailscale.ip || '已连接') : '未连接', button('查看', () => jump(6), 'ch-secondary'))
      )
     ),
     card('系统资源', '内存、存储与温控状态',
      el('ch-mem-head', el('ch-label', '运行内存'), mk('b', 'ch-mem-val', d.memory + '%')),
      el('ch-sub', '已使用'),
      (() => { const bar = el('ch-bars'); const fill = el(''); fill.style.width = Math.max(0, Math.min(100, Number(d.memory) || 0)) + '%'; bar.appendChild(fill); return bar; })(),
      el('ch-stat-grid',
       el('ch-stat', span('', '可写空间'), mk('b', '', fmtMB(d.free))),
       el('ch-stat', span('', '风扇档位'), mk('b', '', (d.fan === undefined || d.fan === null ? '—' : d.fan) + ' / 4'))
      ),
      row('自动温控', '55 / 65 / 72 / 80°C 分段，短时加速后恢复', (() => {
       const b = button(d.boost ? '正在加速' : '加速 1 分钟', () => act('boost', '', '', '已启动风扇加速'), d.boost ? 'ch-ghost' : 'ch-secondary');
       if (d.boost) b.disabled = true;
       return b;
      })())
     ),
     wide('常用工具', '进入常用管理页面',
      el('ch-tools',
       tool('store', 'iStore 商城', '安装和管理插件', 'store/pages', true),
       tool('package', '软件包', 'opkg 软件包管理', 'system/package-manager'),
       tool('wifi', '无线设置', 'SSID、信道与功率', 'network/wireless'),
       tool('download', '备份与恢复', '配置备份与固件升级', 'system/flash'),
       tool('reboot', '重启路由器', '安全重启设备', 'system/reboot'),
       tool('external', '原生概览', '打开完整 OpenWrt 面板', 'status/overview')
      ),
      note('当前页面的临时中继在重启后清除。系统升级前请单独保存自定义服务和配置。')
     )
    );

    const hour = input('time', '', d.schedule && d.schedule !== 'off' ? d.schedule : '04:00');
    const [scheduleWrap, enable] = toggle('每日定时重启', !!d.schedule && d.schedule !== 'off', '按路由器本地时间执行，重启会结束临时中继');
    hour.disabled = !enable.checked;
    enable.addEventListener('change', () => { hour.disabled = !enable.checked; });
    const details = el('ch-details',
     mk('summary', '', '定时维护'),
     el('ch-details-body',
      el('ch-form-grid', field('重启时间', hour)),
      scheduleWrap,
      el('ch-form-actions', button('保存计划', () => act('schedule', enable.checked ? hour.value : 'off', '', '定时计划已保存'), 'ch-primary'))
     )
    );
    add(wide('系统维护', '自动维护与重启计划', details));
   } else if (page === 1) {
    const wiredBtn = button('关闭无线中继', () => {
     if (confirm('关闭中继后需要 WAN 或 USB 联网。继续？')) return act('wired', '', '', '无线中继已关闭，状态已刷新', 7000);
    }, 'ch-ghost');
    if (!d.relay) wiredBtn.disabled = true;

    add(wide('网络优先级', '当前使用 · ' + sourceLabel(d),
     el('ch-rows',
      row('有线 WAN · 自动获取 IP', '默认优先使用有线网络', status(d.wan ? '已连接' : '未连接', d.wan ? 'ok' : 'warn')),
      row('USB 联网', d.usb?.ip || '手机通过数据线共享网络', button('切换优先级', () => jump(7), 'ch-secondary')),
      row('无线中继', d.relay ? '当前上游：' + (d.ssid || '未知') : '当前未连接', status(d.relay ? '已连接' : '待机', d.relay ? 'ok' : 'warn'))
     ),
     el('ch-links', wiredBtn, link('接口设置', 'network/interfaces'))
    ));

    const results = el('ch-scan-list'), pickedNet = el('ch-picked');
    pickedNet.hidden = true;
    const scan = button('扫描附近 Wi-Fi', async () => {
     scan.disabled = true;
     results.replaceChildren(note('扫描中，可能需要十几秒…'));
     pickedNet.replaceChildren();
     pickedNet.hidden = true;
     try {
      const r = await scanCall();
      results.replaceChildren();
      const nets = Array.isArray(r.items) ? r.items : [];
      if (!nets.length) { results.append(note('未发现网络，请稍后再试')); show('未发现可用无线网络', 'warn'); return; }
      show('发现 ' + nets.length + ' 个无线网络', 'ok');
      nets.forEach((n, i) => {
       const restricted = n.band === 5 && n.channel >= 52 && n.channel <= 144;
       const b = button('选择', () => {
        const pass = input('password', '输入上游 Wi-Fi 密码');
        const [rememberWrap, box] = toggle('保存到路由器，重启时自动连接', false);
        const connectBtn = button('连接此网络', () => act('relay', i + 1, JSON.stringify({ key: pass.value, remember: box.checked, ssid: n.ssid, band: n.band }), '无线连接已提交，当前状态已刷新', 31000), 'ch-primary');
        const cancelBtn = button('取消', () => { pickedNet.hidden = true; pickedNet.replaceChildren(); }, 'ch-ghost');
        pickedNet.hidden = false;
        pickedNet.replaceChildren(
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
      results.replaceChildren(note('扫描超时，请重试'));
      show('扫描超时，请重试', 'err');
     } finally {
      scan.disabled = false;
     }
    }, 'ch-primary');
    scan.prepend(ico('search'));
    add(wide('连接新网络', '默认仅本次使用。切换中继时无线会短暂断开，建议用另一频段操作。',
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
     if (confirm('修改后无线会短暂中断，临时中继会结束。确认保存？')) {
      return act('wifi', '', JSON.stringify({ n0: n0.value, n1: same.checked ? n0.value : n1.value, key: key.value }), '无线设置已保存，请重新连接 Wi-Fi', 8000);
     }
    };
    add(wide('本机 Wi-Fi', '修改路由器发射的无线网络',
     sameWrap,
     el('ch-form-grid',
      field('2.4 GHz 名称', n0),
      field('5 GHz 名称', n1),
      el('ch-span-2', field('新无线密码 · 两个频段共用', key, '留空则保留现有密码'))
     ),
     el('ch-form-actions', button('保存无线设置', applyWifi, 'ch-primary')),
     note('修改后需要重新连接 Wi-Fi；如果当前使用临时中继，中继会结束。')
    ));

    if (d.profiles && d.profiles.length) {
     add(wide('已保存的网络', '断电重启后会自动连接已记住的网络',
      el('ch-rows', ...d.profiles.map(prof => row(prof.name, prof.id === d.active ? '开机自动连接' : '已保存的中继',
       el('ch-links',
        button('连接', () => act('saved', prof.id, '', '已切换到保存的无线网络，状态已刷新', 30000), 'ch-secondary'),
        button('忘记', () => { if (confirm('删除保存的中继？')) return act('forget', prof.id, '', '已删除保存的网络'); }, 'ch-danger')
       ))))
     ));
    }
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
     note('国内直连模式下，境外流量使用选定节点。全局代理保留局域网、广告和自定义例外。'),
     el('ch-links', button('配置分流规则', () => jump(3), 'ch-secondary'), button('管理广告过滤', () => jump(4), 'ch-ghost'))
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
    const currentNodeSub = el('ch-sub', picked);
    const currentNodeStatus = status(d.mode === 'direct' ? '已停用' : '生效中', d.mode === 'direct' ? 'warn' : 'ok');
    const drawNodes = () => {
     nodes.replaceChildren();
     const selectedCountry = countrySel.value;
     const scoped = selectedCountry ? allNodes.filter(n => n.country === selectedCountry) : allNodes;
     const list = scoped.slice().sort((a, b) => (a.delay || 99999) - (b.delay || 99999));
     const q = search.value.trim().toLowerCase();
     const filtered = list.filter(n => n.name.toLowerCase().includes(q));
     scopeInfo.textContent = '当前显示 ' + filtered.length + ' 个节点' + (selectedCountry ? ' · ' + selectedCountry : '');
     search.placeholder = selectedCountry ? '在' + selectedCountry + '节点中搜索' : '搜索节点或地区';
     if (!filtered.length) { nodes.appendChild(note(selectedCountry ? '这个国家暂无可匹配的节点' : '没有匹配的节点')); return; }
     filtered.forEach(n => {
      const active = d.selected === n.name;
      const b = button(null, async () => {
       if (d.selected === n.name && !busy) { show('当前已使用该节点', 'ok'); return false; }
       const oldMode = visualMode, oldCountry = visualCountry;
       nodes.querySelectorAll('button.ch-node.on').forEach(x => x.classList.remove('on'));
       b.classList.add('on');
       currentNodeSub.textContent = n.name;
       setChip(currentNodeStatus, '切换中', 'warn');
       visualMode = n.name;
       syncAutoVisual();
       const ok = await act('node', n.name, '', '节点已切换，新连接生效');
       if (!ok && root.contains(b)) {
        b.classList.remove('on');
        const old = nodes.querySelector('button.ch-node[data-active="1"]');
        if (old) old.classList.add('on');
        currentNodeSub.textContent = picked;
        setChip(currentNodeStatus, d.mode === 'direct' ? '已停用' : '生效中', d.mode === 'direct' ? 'warn' : 'ok');
        visualMode = oldMode;
        visualCountry = oldCountry;
        syncAutoVisual();
       }
      }, 'ch-node' + (active ? ' on' : ''));
      if (active) b.dataset.active = '1';
      if (n.kind) b.title = n.kind;
      const nodeState = n.alive === false ? 'err' : (n.delay === 0 ? 'warn' : 'ok');
      const nodeDot = span('ch-dot ch-node-dot ' + nodeState);
      b.appendChild(el('ch-node-name', nodeDot, span('', n.name)));
      b.appendChild(span('ch-node-meta', n.delay ? n.delay + ' ms' : '暂无测速'));
      nodes.appendChild(b);
     });
    };
    search.addEventListener('input', drawNodes);
    const speedBtn = button('重新测速', () => act('speed', '', '', '测速完成，节点延迟已刷新', 15000), 'ch-ghost');
    speedBtn.prepend(ico('refresh'));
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
     globalBtn.disabled = g;
     globalBtn.className = g ? 'ch-primary' : 'ch-secondary';
     const selected = countrySel.value;
     const same = c && visualCountry === selected && !!selected;
     countryBtn.textContent = !selected ? '选择国家' : same ? '使用中' : c ? '切换' : '启用';
     countryBtn.disabled = !selected || same;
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
     stableNodeOptions.push([staticInfo.name, STATIC_LABEL + ' · ' + stateText]);
    }
    stableNodeList.forEach(n => stableNodeOptions.push([n.name, formatNodeName(n.name) + (n.alive === false ? ' · 离线' : n.delay ? ' · ' + n.delay + ' ms' : ' · 未测速')]));
    if (!stableNodeOptions.length) stableNodeOptions.push(['', '暂无可用节点']);
    const staticCard = staticInfo ? el('ch-auto-card' + (staticUi.services.length ? ' on' : ''),
     el('ch-auto-info', dot(staticUi.state), el('', mk('b', '', STATIC_LABEL),
      span('ch-sub', staticUi.text + ' · ' + (staticUi.services.length ? '供 ' + staticUi.services.join('、') + ' 使用' : '当前没有服务使用它'))
     )),
     el('ch-auto-controls', status(staticUi.services.length ? '已分配 ' + staticUi.services.length + ' 项' : '未分配', staticUi.services.length ? staticUi.state : 'off'))
    ) : null;
    const rowState = (enabled, node) => {
     if (!enabled || !node) return 'off';
     if (staticInfo && node === staticInfo.name) return staticInfo.loaded ? (staticInfo.checked ? (staticInfo.ok ? 'ok' : 'err') : 'warn') : 'warn';
     return 'ok';
    };
    const stableRows = STABLE_DEFS.map(def => {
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
    add(wide('服务固定节点开关', '每个服务独立开关和节点。美国固定 ISP 是可选独立出口，关闭某服务只影响该服务。',
     el('ch-stable-list', staticCard, ...stableRows),
     note('OpenAI、Claude、Google 与 Gemini 使用独立规则组。美国固定 ISP（Proxiware）走专用 SOCKS5，不参与全局自动选速、按国家自动选择或 DNS；点击“重新测速”可刷新它的状态。')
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
    const url = input('password', '新订阅的 HTTPS 地址');
    add(wideWith('节点订阅', '当前订阅地址已隐藏，更换时仅接受兼容的 Clash YAML 订阅', updateBtn,
     total ? el('ch-usage', usage, mk('b', '', Math.round(percent) + '% 已用')) : null,
     el('ch-stat-grid',
      el('ch-stat', span('', '剩余流量'), mk('b', '', total ? (remain / 1073741824).toFixed(2) + ' GB' : '—')),
      el('ch-stat', span('', '到期时间'), mk('b', '', fmtDateOnly(inf.Expire)))
     ),
     total ? note('总流量 ' + (total / 1073741824).toFixed(2) + ' GB，每 24 小时自动更新订阅与规则。') : note('服务商未返回流量信息，仍会每 24 小时更新订阅与规则。'),
     el('ch-form-grid', el('ch-span-2', field('订阅地址', url, '仅支持 HTTPS，校验失败时继续使用旧订阅'))),
     el('ch-form-actions', button('更换订阅', () => {
      if (url.value && confirm('验证并替换当前订阅？')) return act('subscription', url.value, '', '新订阅已提交验证，完成后自动替换', 12000);
     }, 'ch-danger'))
    ));
   } else if (page === 3) {
    const rules = (Array.isArray(d.customRules) ? d.customRules : []).map(r => ({ kind: r.kind, value: r.value, action: r.action }));
    const countChip = span('ch-chip', rules.length + ' 条');
    const kindSel = select(Object.keys(ruleKindLabels).map(k => [k, ruleKindLabels[k]]));
    const valueIn = input('text', '例如 google.com 或 8.8.8.8/32');
    const actionSel = select(Object.keys(ruleActionLabels).map(k => [k, ruleActionLabels[k]]));
    const list = el('ch-custom-list');
    const drawRules = () => {
     countChip.textContent = rules.length + ' 条';
     list.replaceChildren();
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
       if (!confirm('删除这条规则？')) return;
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
     const ok = await act('policy', d.mode, JSON.stringify({ ads: d.ads, adsForeign: d.adsForeign, white: d.white, black: d.black, direct: d.direct, rules: next }), message, 4500);
     if (!ok) { rules.splice(0, rules.length, ...old); drawRules(); }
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
    add(
     wideWith('自定义分流规则', '规则从上到下匹配，优先于广告过滤和国内直连', countChip,
      el('ch-rule-form',
       field('规则类型', kindSel),
       field('匹配内容', valueIn),
       field('流量走向', actionSel),
       addRule
      ),
      note('支持域名后缀、完整域名、域名关键字和 IPv4 网段。单个 IP 会自动补全为 /32。'),
      list
     ),
     card('匹配顺序', '从高到低依次判断',
      el('ch-rows',
       row('1 · 局域网与直连设备', '私有网段和设备直连始终绕过代理'),
       row('2 · 白名单与黑名单', '域名白名单优先直连，黑名单优先拦截'),
       row('3 · 自定义规则', '按本页从上到下的顺序匹配'),
       row('4 · 广告过滤与国内规则', '广告拦截，国内域名和 IP 直连'),
       row('5 · 默认走向', d.mode === 'all' ? '未命中流量全部走代理' : d.mode === 'direct' ? '未命中流量全部直连' : '未命中流量走当前节点')
      ),
      el('ch-links', button('管理白名单与黑名单', () => jump(4), 'ch-secondary'), button('管理直连设备', () => jump(5), 'ch-ghost'))
     )
    );
   } else if (page === 4) {
    const [adsWrap, check] = toggle('拦截国内广告与追踪域名', d.ads, 'anti-AD 规则库，拦截国内常见广告、统计和追踪域名');
    const [foreignWrap, foreignCheck] = toggle('拦截国外广告与追踪域名', d.adsForeign, 'OISD Small 规则库，补充拦截国外广告联盟、统计和追踪域名');
    const white = textarea('每行一个域名', d.white, 3);
    const black = textarea('每行一个域名', d.black, 3);
    const adCount = ((d.rules && d.rules.ads && d.rules.ads.count) || 0) + ((d.rules && d.rules['ads-global'] && d.rules['ads-global'].count) || 0);
    const dirtyChip = status('当前已生效', 'ok');
    const markDirty = () => setChip(dirtyChip, '有未保存修改', 'warn');
    check.addEventListener('change', markDirty);
    foreignCheck.addEventListener('change', markDirty);
    white.addEventListener('input', markDirty);
    black.addEventListener('input', markDirty);
    const saveFilter = button('保存过滤设置', () => settings(d.mode, check.checked, foreignCheck.checked, white.value, black.value), 'ch-primary');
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
    const bypassList = Array.isArray(d.adsBypass) ? d.adsBypass : [];
    add(
     el('ch-card', cardHead('广告过滤', '分别控制国内与国外广告规则', dirtyChip),
      el('ch-stat-grid',
       el('ch-stat', span('', '本次服务命中'), mk('b', '', (d.hits || 0) + ' 次')),
       el('ch-stat', span('', '广告规则'), mk('b', '', adCount + ' 条'))
      ),
      pauseBox,
      adsWrap,
      foreignWrap,
      el('ch-rows',
       row('按设备跳过广告过滤', bypassList.length ? (bypassList.length + ' 台设备不拦截广告，其他设备正常过滤') : '所有设备都使用广告过滤', button('管理设备', () => jump(5), 'ch-secondary'))
      ),
      el('ch-form-grid',
       field('白名单 · 优先直连', white, '每行一个域名，匹配其子域名'),
       field('黑名单 · 总是拦截', black, '每行一个域名，匹配其子域名')
      ),
      el('ch-form-actions', saveFilter),
      note('国内与国外规则可分别开关；暂停期间开关保持原设置，到期自动恢复。域名过滤无法去除所有视频内嵌广告。'),
      el('ch-links', button('配置分流规则', () => jump(3), 'ch-secondary'))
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
    const fixedCount = clients.filter(x => x.fixed).length;
    const fixedValue = mk('b', '', fixedCount + ' 台');
    const dirtyChip = status('当前已生效', 'ok');
    const directValue = mk('b', '', direct.size + ' 台');
    const adValue = mk('b', '', adBypass.size + ' 台');
    const markDirty = () => {
     directValue.textContent = direct.size + ' 台';
     adValue.textContent = adBypass.size + ' 台';
     setChip(dirtyChip, '有未保存修改', 'warn');
    };
    const savedDirect = String(d.direct || '').split(/[\s,]+/).filter(Boolean).sort().join(',');
    const savedBypass = [...(Array.isArray(d.adsBypass) ? d.adsBypass : [])].sort().join(',');
    const hasPending = () => [...direct].sort().join(',') !== savedDirect || [...adBypass].sort().join(',') !== savedBypass;
    const applyFix = async (op, extra, text) => {
     if (hasPending()) {
      const saved = await settings(d.mode, d.ads, d.adsForeign, d.white, d.black, [...direct].join(','), d.customRules, { adsBypass: [...adBypass] });
      if (!saved) return false;
     }
     return act('fixip', op, extra, text, 900);
    };
    const tailOf = ip => (String(ip || '').match(/\.(\d{1,3})$/) || [])[1] || '';
    const POOL_MIN = 100, POOL_MAX = 249;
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
      const tail = input('text', '100-249', tailOf(isFixed ? fixedIp : x.ip));
      tail.className = 'ch-ip-tail';
      tail.inputMode = 'numeric';
      tail.maxLength = 3;
      tail.autocomplete = 'off';
      tail.title = '只需输入最后三位（100–249）';
      tail.setAttribute('aria-label', (x.name || x.ip) + ' 固定 IP 末三位');
      tail.addEventListener('input', () => { const v = tail.value.replace(/\D/g, '').slice(0, 3); if (v !== tail.value) tail.value = v; });
      const saveBtn = button('保存', async () => {
       const raw = tail.value.trim();
       if (!/^\d{1,3}$/.test(raw) || Number(raw) < POOL_MIN || Number(raw) > POOL_MAX) { show('末三位需在 100–249 之间', 'err'); tail.focus(); return false; }
       const ip = '192.168.88.' + String(Number(raw));
       if (isFixed && ip === fixedIp) { show('固定 IP 没有变化', 'warn'); return false; }
       const label = isFixed ? '已把 ' + (x.name || '该设备') + ' 固定为 ' : '已固定 ' + (x.name || '该设备') + ' 为 ';
       return applyFix('on', JSON.stringify({mac: x.mac, ip, name: x.name || ''}), label + ip + (ip !== x.ip ? '，重新联网后生效' : ''));
      }, 'ch-primary ch-mini');
      const cancelBtn = button('取消', () => closeEditor(true), 'ch-ghost ch-mini');
      const removeBtn = isFixed ? button('解除固定', () => applyFix('off', JSON.stringify({mac: x.mac}), '已解除 ' + (x.name || x.ip) + ' 的 IP 固定'), 'ch-fix-remove ch-mini') : null;
      const box = el('ch-fix-editor',
       el('ch-fix-edit', span('ch-fix-label', '固定为'), span('ch-ip-prefix', '192.168.88.'), tail),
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
     const meta = x.ip + ' · ' + (x.band || (isFixed ? '已固定 · 最近未连接' : '租约记录')) + (x.band ? ' · ↓ ' + bytes(x.tx || 0) + ' ↑ ' + bytes(x.rx || 0) : '');
     const row = el('ch-device',
      el('ch-device-ico', ico('devices')),
      el('ch-device-info', el('ch-device-name', el('ch-label', x.name || '设备'), fixTag), el('ch-sub', meta)),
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
    add(wideWith('局域网设备', '点设备名称旁的“固定 IP”设置地址末三位（100–249）；火箭图标控制代理，AD 图标控制广告过滤。开关修改后点“保存设备设置”。', dirtyChip,
     el('ch-stat-grid ch-stat-grid-4',
      el('ch-stat', span('', '设备总数'), mk('b', '', clients.length + ' 台')),
      el('ch-stat', span('', '已固定 IP'), fixedValue),
      el('ch-stat', span('', '直连设备'), directValue),
      el('ch-stat', span('', '跳过广告过滤'), adValue)
     ),
     deviceRows.length ? el('', ...deviceRows) : note('暂无局域网设备记录。'),
     el('ch-form-actions',
      button('保存设备设置', () => settings(d.mode, d.ads, d.adsForeign, d.white, d.black, [...direct].join(','), d.customRules, { adsBypass: [...adBypass] }), 'ch-primary'),
      link('无线设置', 'network/wireless')
     )
    ));
   } else if (page === 7) {
    const usb = d.usb || {};
    const [netWrap, net] = toggle('USB 联网', usb.enabled, 'iPhone 开启个人热点后解锁并信任此设备。安卓开启 USB 网络共享。');
    const [shareWrap, share] = toggle('局域网共享', usb.share, '开启后，局域网设备可用访客身份访问已挂载的 USB 磁盘。');
    const [writeWrap, write] = toggle('允许局域网写入', !!usb.write, '关闭时为只读。开启后局域网设备可以修改或删除共享文件。');
    write.disabled = !usb.share;
    const bindSwitch = (control, op) => {
     control.onchange = async () => {
      control.disabled = true;
      const labels = {
       usbNet: control.checked ? 'USB 联网已开启' : 'USB 联网已关闭',
       usbShare: control.checked ? '局域网 USB 共享已开启' : '局域网 USB 共享已关闭',
       usbWrite: control.checked ? 'USB 共享已允许写入' : 'USB 共享已设为只读'
      };
      if (!await act(op, control.checked ? 'on' : 'off', '', labels[op] || '设置已更新')) control.checked = !control.checked;
      control.disabled = false;
     };
    };
    bindSwitch(net, 'usbNet');
    bindSwitch(share, 'usbShare');
    bindSwitch(write, 'usbWrite');
    const priority = select([['auto', '自动 · 有线 WAN → USB → 无线中继'], ['usbwan', '优先 USB'], ['office_tmp', '优先无线中继']]);
    priority.value = usb.preferred || 'auto';
    priority.onchange = async () => {
     if (!await act('usbPriority', priority.value, '', '联网优先级已更新')) priority.value = usb.preferred;
    };
    const connection = usb.up ? usb.ip : !usb.netReady ? '驱动待检查' : !usb.enabled ? '已关闭' : usb.driver ? '已检测到手机，等待分配地址' : '未检测到 USB 设备';
    const connectionHint = usb.up ? 'USB 联网正在工作' : usb.driver ? '已识别到手机网卡，请保持热点或 USB 网络共享开启' : usb.enabled ? '请确认数据线支持数据传输，并在手机上开启个人热点或 USB 网络共享' : '打开上方开关后才会尝试识别手机';
    const pair = button('配对 iPhone', () => act('usbPair', '', '', '已发送 iPhone 配对请求', 2000), 'ch-secondary');
    add(wide('手机联网', '当前使用 · ' + sourceLabel(d), netWrap,
     row('USB 状态', connectionHint, status(connection, usb.up ? 'ok' : 'warn')),
     field('上网优先级', priority, '优先线路断开后，自动使用可用线路。'),
     el('ch-links', pair, button('管理中继', () => jump(1), 'ch-ghost'))));
    const disks = Array.isArray(usb.disks) ? usb.disks : [];
    const size = value => value >= 1073741824 ? (value / 1073741824).toFixed(1) + ' GB' : Math.round(value / 1048576) + ' MB';
    add(wide('USB 存储', '支持 exFAT、FAT32、NTFS、ext4。拔出前请先弹出所有分区。',
     disks.length ? el('ch-rows', ...disks.map(disk => {
      const mounted = !!disk.format;
      const info = mounted ? disk.format + ' · 可用 ' + size(disk.free) + ' / ' + size(disk.size) : '未挂载 · ' + size(disk.size);
      const action = mounted ? 'eject' : 'mount';
      return row(disk.device, info, button(mounted ? '安全弹出' : '挂载', () => act('usbDisk', action + ':' + disk.device, '', mounted ? '分区已弹出' : '分区已挂载'), 'ch-secondary'));
     })) : note(usb.storageReady ? '等待插入 U 盘或移动硬盘' : '存储驱动待检查'),
     shareWrap,
     writeWrap,
     usb.share ? row('访客访问', 'smb://192.168.88.1/USB', status(usb.running ? '共享中' : '等待挂载', usb.running ? 'ok' : 'warn')) : null,
     el('ch-links', button('刷新设备', async () => {
      show('正在刷新 USB 设备…', 'busy');
      try { await reload(true); show('USB 设备状态已刷新', 'ok'); }
      catch (e) { show('刷新失败，请稍后重试', 'err'); }
     }, 'ch-ghost'))));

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
    add(wide('配置备份', '保存路由器配置、代理规则和面板设置，升级或重置后可恢复',
     el('ch-stat-grid',
      el('ch-stat', span('', '上次备份'), mk('b', '', backup.last ? fmtEpoch(backup.last) : '—')),
      el('ch-stat', span('', '备份位置'), mk('b', '', backup.path || '—'))
     ),
     autoBackupWrap,
     el('ch-form-actions', downloadBtn, usbBackupBtn, link('恢复配置', 'system/flash')),
     note('备份包含 Wi-Fi 密码、订阅信息和节点凭据，请只保存在自己的安全位置。恢复入口在原生“备份与升级”页面。')
    ));
   } else {
    const t = d.tailscale || {};
    const online = !!t.online;
    const enabled = t.enabled !== undefined ? !!t.enabled : online;
    const stateLabel = !t.installed ? '未安装' : online ? '已连接' : (t.state === 'NeedsLogin' ? '等待登录' : enabled ? '连接中' : '已关闭');
    const routeOk = !!t.subnetApproved;
    const relayNames = { lax: '洛杉矶', sfo: '旧金山', tok: '东京', hkg: '香港', sin: '新加坡' };
    const [tsSwitchWrap, tsSwitch] = toggle('启用 Tailscale', enabled, '关闭后，外部设备无法通过 Tailscale 访问家里局域网');
    tsSwitch.addEventListener('change', async () => {
     const want = tsSwitch.checked;
     const saved = await act('tailscale', want ? 'up' : 'down', '', want ? 'Tailscale 已启用，正在连接' : 'Tailscale 已关闭', 3500);
     if (!saved) tsSwitch.checked = !want;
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
    add(wideWith('Tailscale 内网穿透', '无需公网 IP，手机和电脑登录同一账号即可访问家里局域网',
     status(stateLabel, online ? 'ok' : (t.state === 'NeedsLogin' ? 'warn' : enabled ? 'warn' : 'err')),
     tsSwitchWrap,
     el('ch-stat-grid',
      el('ch-stat', span('', '路由器 Tailscale 地址'), mk('b', '', t.ip || '—')),
      el('ch-stat', span('', '已连接设备'), mk('b', '', (Number(t.peers) || 0) + ' 台')),
      el('ch-stat', span('', '局域网网段'), mk('b', '', '192.168.88.0/24')),
      el('ch-stat', span('', '子网路由'), mk('b', '', routeOk ? '已生效' : '待批准'))
     ),
     el('ch-rows',
      row('设备名称', 'Tailscale 管理后台中的设备名', t.hostname || 'cudy-tr3600'),
      row('连接状态', online ? '已连接到 Tailscale 网络' : (t.state === 'NeedsLogin' ? '需要登录授权' : '当前未连接'), status(stateLabel, online ? 'ok' : 'warn')),
      row('中继节点', online ? (relayNames[t.relay] || t.relay || '自动选择') : '—'),
      row('子网路由', routeOk ? '手机和电脑可访问 192.168.88.0/24' : '需要在 Tailscale 后台批准 192.168.88.0/24', status(routeOk ? '已生效' : '待批准', routeOk ? 'ok' : 'warn'))
     ),
     el('ch-links',
      tsLink,
      loginLink
     ),
     note('在外面使用时，在 iPhone 和 Mac 上打开 Tailscale 并登录同一账号，即可访问 http://192.168.88.1 和家里局域网设备。首次使用需要在 Tailscale 后台批准 192.168.88.0/24 子网路由。')
    ));
   }
  }

  paint();
  show('');
  reload(false).catch(() => {});
  const timer = setInterval(() => {
   if (!root.isConnected) { clearInterval(timer); return; }
   if (!document.hidden && !busy) reload(false).catch(() => show('连接中断，恢复后请刷新页面'));
  }, 5000);
  return root;
 }
});
