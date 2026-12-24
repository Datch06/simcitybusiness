// Style of the HTML layer drawn over the canvas.
export const CSS = `
.bs-layer{position:absolute;inset:0;overflow:hidden;pointer-events:none;font-family:ui-rounded,"SF Pro Rounded","Nunito",system-ui,sans-serif;color:#48301f;-webkit-font-smoothing:antialiased}
.bs-tag{position:absolute;left:0;top:0;white-space:nowrap;will-change:transform}
.bs-name{font-size:11.5px;font-weight:700;line-height:1;padding:4px 8px 4px 7px;border-radius:20px;background:rgba(255,249,236,.93);box-shadow:0 1px 0 rgba(90,55,30,.18),0 3px 8px rgba(70,40,20,.16);display:flex;gap:5px;align-items:center}
.bs-name i{width:7px;height:7px;border-radius:50%;background:var(--c);flex:none}
.bs-name small{font-size:10px;font-weight:600;opacity:.75}
.bs-room{font-size:12px;font-weight:800;letter-spacing:.02em;padding:5px 11px;border-radius:9px;background:var(--c);color:#fffaf0;text-shadow:0 1px 1px rgba(60,30,10,.35);box-shadow:0 2px 0 rgba(70,40,20,.22),0 5px 12px rgba(70,40,20,.14)}
.bs-lot,.bs-soon{pointer-events:auto;cursor:pointer;text-shadow:none}
.bs-lot{background:#fffaf0;color:#8a4a1c;border:2px dashed #c98a4c}
.bs-soon{background:rgba(255,250,240,.82);color:#6b4a30;font-weight:700}
.bs-bubble{font-size:12px;font-weight:600;line-height:1.28;padding:7px 11px;border-radius:14px;background:#fffaf0;box-shadow:0 2px 0 rgba(90,55,30,.16),0 6px 16px rgba(70,40,20,.22);width:max-content;max-width:190px;white-space:normal;display:flex;gap:8px;align-items:flex-start;pointer-events:auto;cursor:pointer}
.bs-bubble.tail::after{content:"";position:absolute;left:50%;bottom:-5px;width:11px;height:11px;margin-left:-6px;background:inherit;transform:rotate(45deg);border-radius:2px;z-index:-1}
.bs-bubble .txt{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden}
.bs-bubble b{display:block;font-size:10.5px;font-weight:800;opacity:.8}
.bs-bubble u{flex:none;text-decoration:none;width:21px;height:21px;border-radius:50%;display:grid;place-items:center;font-size:14px;font-weight:900;color:#fff8e8;background:var(--c)}
.bs-boss{background:#ffc75a;color:#4a2a0c;border:2px solid #fff3d2;--c:#c65a1c;font-size:12.5px;max-width:220px}
.bs-boss u{animation:bs-pulse 1.3s ease-in-out infinite}
.bs-ready{background:#e3f3cf;color:#21421f;border:2px solid #f6ffe9;--c:#3c9158}
.bs-ask{--c:#c4701a}
.bs-say{font-weight:600;max-width:165px;font-size:11.5px}
.bs-say .txt{-webkit-line-clamp:2}
.bs-narrow .bs-room{font-size:9.5px;padding:3px 7px;border-radius:7px}
.bs-narrow .bs-bubble:not(.bs-min){font-size:11px;max-width:160px}
.bs-min{padding:3px;border-radius:50%;gap:0}
.bs-min .body{display:none}
.bs-min::after{display:none}
.bs-chief{width:17px;height:17px;border-radius:50%;display:grid;place-items:center;font-size:11px;line-height:1;background:#ffc21f;color:#3a2204;border:2px solid #fffaf0;box-shadow:0 1px 4px rgba(50,25,5,.55)}
.bs-narrow .bs-chief{width:13px;height:13px;font-size:8px;border-width:1px}
.bs-queue s{position:absolute;right:-6px;top:-7px;min-width:17px;height:17px;border-radius:9px;display:grid;place-items:center;text-decoration:none;font-size:11px;font-weight:900;line-height:1;background:#48301f;color:#fffaf0;border:2px solid #fffaf0}
.bs-queue.bs-min{width:34px;height:34px;box-sizing:border-box;align-items:center;justify-content:center;border:2px solid #fff3d2}
.bs-queue.bs-min u{width:24px;height:24px}
.bs-lead{border:3px solid #c2410c;animation:bs-ring 1.6s ease-out infinite}
.bs-queue.bs-lead.bs-min{width:42px;height:42px;border:3px solid #c2410c}
.bs-lead s{background:#c2410c}
@keyframes bs-ring{0%{box-shadow:0 0 0 0 rgba(194,65,12,.6),0 6px 16px rgba(70,40,20,.22)}100%{box-shadow:0 0 0 11px rgba(194,65,12,0),0 6px 16px rgba(70,40,20,.22)}}
.bs-coin{font-size:16px;font-weight:900;color:#fff8e2;background:#2f6b42;border:2px solid #f6ffe9;border-radius:20px;padding:4px 12px;box-shadow:0 6px 16px rgba(70,40,20,.3);animation:bs-rise 2.4s ease-out forwards;display:flex;gap:9px;align-items:center}
.bs-coin span{display:flex;gap:4px;align-items:center}
.bs-coin em{width:12px;height:12px;border-radius:50%;background:#f2bd45;border:2px solid #ffe7a3;box-shadow:0 1px 0 #7a4a12}
@keyframes bs-pulse{0%,100%{transform:scale(1)}50%{transform:scale(1.18)}}
@keyframes bs-rise{0%{opacity:0;translate:0 8px}12%{opacity:1}75%{opacity:1}100%{opacity:0;translate:0 -44px}}
@media (prefers-reduced-motion:reduce){.bs-boss u,.bs-lead{animation:none}.bs-coin{animation-duration:2.4s}}
`;
