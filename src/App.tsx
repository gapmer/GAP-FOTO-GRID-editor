import React, { useEffect, useMemo, useRef, useState } from "react";
import JSZip from "jszip";
import { saveAs } from "file-saver";
import "./style.css";

const BRAND = "GAP-FOTO-GRID-FREE";

type Rect = { x: number; y: number; w: number; h: number };
type Template = { key:string; label:string; compW:number; compH:number; rects:Rect[]; badge?:string };

const TEMPLATES: Template[] = [
  { key: "v12_plus_2sq", label: "แนวตั้ง 1:2 + 1:1 x2", badge:"3 ชิ้น", compW: 2, compH: 2, rects: [
    { x: 0, y: 0, w: 1, h: 2 }, { x: 1, y: 0, w: 1, h: 1 }, { x: 1, y: 1, w: 1, h: 1 }
  ]},
  { key: "v23_plus_3sq", label: "แนวตั้ง 2:3 + 1:1 x3", badge:"4 ชิ้น", compW: 3, compH: 3, rects: [
    { x: 0, y: 0, w: 2, h: 3 }, { x: 2, y: 0, w: 1, h: 1 }, { x: 2, y: 1, w: 1, h: 1 }, { x: 2, y: 2, w: 1, h: 1 }
  ]},
  { key: "h21_plus_2sq", label: "แนวนอน 2:1 + 1:1 x2", badge:"3 ชิ้น", compW: 2, compH: 2, rects: [
    { x: 0, y: 0, w: 2, h: 1 }, { x: 0, y: 1, w: 1, h: 1 }, { x: 1, y: 1, w: 1, h: 1 }
  ]},
  { key: "h32_plus_3sq", label: "แนวนอน 3:2 + 1:1 x3", badge:"4 ชิ้น", compW: 3, compH: 3, rects: [
    { x: 0, y: 0, w: 3, h: 2 }, { x: 0, y: 2, w: 1, h: 1 }, { x: 1, y: 2, w: 1, h: 1 }, { x: 2, y: 2, w: 1, h: 1 }
  ]},
  { key: "4sq", label: "จตุรัส 1:1 x4", badge:"4 ชิ้น", compW: 2, compH: 2, rects: [
    { x: 0, y: 0, w: 1, h: 1 }, { x: 1, y: 0, w: 1, h: 1 }, { x: 0, y: 1, w: 1, h: 1 }, { x: 1, y: 1, w: 1, h: 1 }
  ]},
];

// ❶ FONT LIST (ตามไฟล์ของคุณ)
const FONT_OPTIONS = [
  "Inter","Kanit","Prompt","Sarabun","Mitr","Krub","Bai Jamjuree","Pridi","Chakra Petch",
  "Kodchasan","Anuphan","Charmonman","Chonburi","Sriracha","Itim","Athiti","Srisakdi","Mali",
  "IBM Plex Sans Thai","IBM Plex Sans Thai Looped","Noto Sans Thai","Noto Serif Thai","K2D",
  "Poppins","Montserrat","Roboto","Open Sans","Lato","Source Sans 3","Work Sans","Nunito",
  "Raleway","Urbanist","Outfit","Plus Jakarta Sans","Manrope","Mulish","DM Sans","Quicksand",
  "Rubik","Heebo","IBM Plex Sans","Noto Sans","Noto Serif","Sora","Epilogue","Space Grotesk",
  "League Spartan","Catamaran","Karla","Cabin","Barlow","Barlow Condensed","PT Sans","PT Serif",
  "Merriweather","Merriweather Sans","Josefin Sans","Oswald","Bebas Neue","Anton","Righteous",
  "Fira Sans","Oxygen","Ubuntu","Exo","Exo 2","Teko","Titillium Web","Arimo","Public Sans",
  "Overpass","Source Serif 4","Source Code Pro","Red Hat Display","Red Hat Text","Commissioner",
  "Asap","Epilogue","Outfit","Manrope","Mulish","DM Mono","JetBrains Mono","Space Mono",
  "Varela Round","Hepta Slab","Quicksand","Work Sans","Urbanist","Sofia Sans",
  "Sofia Sans Condensed","Archivo","Archivo Narrow","Hind","Hind Siliguri","Yanone Kaffeesatz",
  "IBM Plex Sans Condensed","Palanquin","Baloo 2","Nunito Sans","DM Serif Display",
  "DM Serif Text","Playfair Display","Libre Baskerville","Libre Franklin","M PLUS Rounded 1c",
  "Saira","Saira Condensed","Onest","Geologica"
];

/** Map template tile aspect to target size for Facebook-friendly export */
const TARGET_SIZE_FOR_ASPECT = (w:number, h:number) => {
  const r = w/h;
  if (Math.abs(r-1)<.01) return { W:1920, H:1920 };
  if (Math.abs(r-.5)<.01) return { W:960, H:1920 };
  if (Math.abs(r-(2/3))<.01) return { W:1280, H:1920 };
  if (Math.abs(r-2)<.01) return { W:1920, H:960 };
  if (Math.abs(r-(3/2))<.01) return { W:1920, H:1280 };
  return r>=1 ? { W:1920, H: Math.round(1920/r)} : { W: Math.round(1920*r), H:1920 };
};

function useImageObject(url:string|null){
  const [img, setImg] = useState<HTMLImageElement|null>(null);
  useEffect(()=>{
    if(!url){ setImg(null); return; }
    const im = new Image();
    im.onload = ()=> setImg(im);
    im.src = url;
    // @ts-ignore
    im.crossOrigin = "anonymous";
  }, [url]);
  return img;
}

// ------- Image Adjust helpers -------
const clamp = (v:number, min=0, max=255) => Math.max(min, Math.min(max, v));

function applyTempTint(data:ImageData, temp:number, tint:number){
  const kT = 0.6, kTi = 0.5;
  const t = temp/100 * 255 * kT;   // warm/cool
  const ti = tint/100 * 255 * kTi; // green/magenta
  const a = data.data;
  for(let i=0;i<a.length;i+=4){
    let r=a[i], g=a[i+1], b=a[i+2];
    r = clamp(r + t - ti*0.5);
    g = clamp(g + ti);
    b = clamp(b - t - ti*0.5);
    a[i]=r; a[i+1]=g; a[i+2]=b;
  }
  return data;
}
function applySaturation(data:ImageData, sat:number){
  const a = data.data;
  for(let i=0;i<a.length;i+=4){
    const r=a[i], g=a[i+1], b=a[i+2];
    const l = 0.2126*r + 0.7152*g + 0.0722*b;
    a[i]   = clamp(l + (r-l)*sat);
    a[i+1] = clamp(l + (g-l)*sat);
    a[i+2] = clamp(l + (b-l)*sat);
  }
  return data;
}
function applyBrightnessContrast(data:ImageData, exposure:number, contrast:number){
  const brightness = Math.pow(2, exposure); // stops
  const c = (259*(contrast+255))/(255*(259-contrast));
  const a = data.data;
  for(let i=0;i<a.length;i+=4){
    a[i]   = clamp(c*(a[i]*brightness-128)+128);
    a[i+1] = clamp(c*(a[i+1]*brightness-128)+128);
    a[i+2] = clamp(c*(a[i+2]*brightness-128)+128);
  }
  return data;
}

const App: React.FC = () => {
  const [fileUrl, setFileUrl] = useState<string|null>(null);
  const img = useImageObject(fileUrl);
  const [tpl, setTpl] = useState(TEMPLATES[0]);
  const [zoom, setZoom] = useState(1);
  const [offX, setOffX] = useState(0);
  const [offY, setOffY] = useState(0);
  const [results, setResults] = useState<string[]>([]);

  // Adjustments
  const [exp, setExp] = useState(0);
  const [contrast, setContrast] = useState(0);
  const [sat, setSat] = useState(1);
  const [temp, setTemp] = useState(0);
  const [tint, setTint] = useState(0);

  // Text overlay
  const [text, setText] = useState("");
  const [font, setFont] = useState(FONT_OPTIONS[0]);
  const [fontSize, setFontSize] = useState(42);
  const [fontWeight, setFontWeight] = useState<"400"|"700">("700");
  const [textColor, setTextColor] = useState("#ffffff");
  const [textX, setTextX] = useState(40);
  const [textY, setTextY] = useState(60);

  // แผงข้อความ (ย่อ/ขยาย)
  const [textPanelOpen, setTextPanelOpen] = useState(true);

  const previewRef = useRef<HTMLCanvasElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const [containerW, setContainerW] = useState(900);

  useEffect(()=>{ document.title = BRAND; }, []);

  // Responsive preview width
  useEffect(()=>{
    const el = hostRef.current;
    if(!el) return;
    const obs = new ResizeObserver((entries)=>{
      const w = Math.max(280, Math.min(1200, Math.floor(entries[0].contentRect.width)));
      setContainerW(w);
    });
    obs.observe(el);
    return ()=>obs.disconnect();
  }, []);

  const previewSize = useMemo(()=>{
    const w = containerW;
    const h = Math.round((tpl.compH / tpl.compW) * w);
    return { w, h };
  }, [tpl, containerW]);

  // Draw preview
  useEffect(()=>{
    const canvas = previewRef.current;
    if(!canvas) return;
    const ctx = canvas.getContext("2d")!;
    canvas.width = previewSize.w;
    canvas.height = previewSize.h;
    const bg = ctx.createLinearGradient(0,0,canvas.width,canvas.height);
    bg.addColorStop(0,"#0d1020");
    bg.addColorStop(1,"#0b0c10");
    ctx.fillStyle = bg;
    ctx.fillRect(0,0,canvas.width,canvas.height);

    if(img){
      const s0 = Math.max(canvas.width / img.width, canvas.height / img.height);
      const s = s0 * zoom;
      const dw = img.width * s;
      const dh = img.height * s;
      const ox = canvas.width/2 + offX - dw/2;
      const oy = canvas.height/2 + offY - dh/2;

      const tmp = document.createElement("canvas");
      tmp.width = Math.max(1, Math.round(dw));
      tmp.height = Math.max(1, Math.round(dh));
      const tctx = tmp.getContext("2d")!;
      tctx.drawImage(img, 0, 0, tmp.width, tmp.height);

      let id = tctx.getImageData(0,0,tmp.width,tmp.height);
      id = applyBrightnessContrast(id, exp, contrast);
      id = applySaturation(id, sat);
      id = applyTempTint(id, temp, tint);
      tctx.putImageData(id, 0, 0);

      ctx.drawImage(tmp, ox, oy, dw, dh);
    }

    // Grid overlay
    ctx.strokeStyle = "rgba(255,255,255,0.94)";
    ctx.lineWidth = 2;
    tpl.rects.forEach(r=>{
      const x = (r.x / tpl.compW) * canvas.width;
      const y = (r.y / tpl.compH) * canvas.height;
      const w = (r.w / tpl.compW) * canvas.width;
      const h = (r.h / tpl.compH) * canvas.height;
      ctx.strokeRect(x+.5, y+.5, w-1, h-1);
    });

    // Text overlay
    if(text.trim()){
      ctx.save();
      ctx.font = `${fontWeight} ${fontSize}px "${font}", ui-sans-serif`;
      ctx.fillStyle = textColor;
      ctx.textBaseline = "top";
      ctx.shadowColor = "rgba(0,0,0,.6)";
      ctx.shadowBlur = 6;
      ctx.fillText(text, textX, textY);
      ctx.restore();
    }
  }, [img, tpl, zoom, offX, offY, previewSize, exp, contrast, sat, temp, tint, text, font, fontSize, textColor, fontWeight, textX, textY]);

  function onFile(e:React.ChangeEvent<HTMLInputElement>){
    const f = e.target.files?.[0];
    if(!f) return;
    setFileUrl(URL.createObjectURL(f));
    setResults([]);
  }
  function resetView(){ setZoom(1); setOffX(0); setOffY(0); }

  function exportAll(){
    if(!img) return;
    const canvas = document.createElement("canvas");
    const cx = previewSize.w/2;
    const cy = previewSize.h/2;
    const s0 = Math.max(previewSize.w/img.width, previewSize.h/img.height);
    const s = s0 * zoom;

    const _results:string[] = [];
    const zip = new JSZip();

    tpl.rects.forEach((r, idx)=>{
      const rx0 = (r.x / tpl.compW) * previewSize.w;
      const ry0 = (r.y / tpl.compH) * previewSize.h;
      const rw = (r.w / tpl.compW) * previewSize.w;
      const rh = (r.h / tpl.compH) * previewSize.h;

      const sx0 = (rx0 - cx - offX) / s + img.width / 2;
      const sy0 = (ry0 - cy - offY) / s + img.height / 2;
      const sx1 = ((rx0 + rw) - cx - offX) / s + img.width / 2;
      const sy1 = ((ry0 + rh) - cy - offY) / s + img.height / 2;
      const csx = Math.max(0, Math.min(img.width, sx0));
      const csy = Math.max(0, Math.min(img.height, sy0));
      const cex = Math.max(0, Math.min(img.width, sx1));
      const cey = Math.max(0, Math.min(img.height, sy1));
      const csw = Math.max(1, cex - csx);
      const csh = Math.max(1, cey - csy);

      const { W, H } = TARGET_SIZE_FOR_ASPECT(r.w, r.h);
      canvas.width = W; canvas.height = H;
      const ctx = canvas.getContext("2d")!;
      ctx.imageSmoothingQuality = "high";

      const tmp = document.createElement("canvas");
      tmp.width = Math.max(1, Math.round(csw));
      tmp.height = Math.max(1, Math.round(csh));
      const tctx = tmp.getContext("2d")!;
      tctx.drawImage(img, csx, csy, csw, csh, 0, 0, tmp.width, tmp.height);

      let id = tctx.getImageData(0,0,tmp.width,tmp.height);
      id = applyBrightnessContrast(id, exp, contrast);
      id = applySaturation(id, sat);
      id = applyTempTint(id, temp, tint);
      tctx.putImageData(id, 0, 0);

      ctx.drawImage(tmp, 0, 0, W, H);

      if(text.trim()){
        const scale = W / rw;
        const localX = (textX - rx0) * scale;
        const localY = (textY - ry0) * scale;
        ctx.save();
        ctx.font = `${fontWeight} ${Math.round(fontSize*scale)}px "${font}", ui-sans-serif`;
        ctx.fillStyle = textColor;
        ctx.textBaseline = "top";
        ctx.shadowColor = "rgba(0,0,0,.6)";
        ctx.shadowBlur = 6;
        ctx.fillText(text, localX, localY);
        ctx.restore();
      }

      const dataUrl = canvas.toDataURL("image/jpeg", 0.95);
      _results.push(dataUrl);
      const bin = atob(dataUrl.split(",")[1]);
      const arr = new Uint8Array(bin.length);
      for(let i=0;i<bin.length;i++) arr[i] = bin.charCodeAt(i);
      zip.file(`grid_${tpl.key}_${idx+1}.jpg`, arr, { binary:true });
    });

    zip.generateAsync({ type:"blob" }).then(content => saveAs(content, `export_${tpl.key}.zip`));
    setResults(_results);
  }

  return (
    <div className="ui-root">
      <header className="topbar" />

      <div className="wrap">
        <section className="tool">
          <div className="panel-head">
            <div className="brand-title">{BRAND}</div>
            <div className="brand-desc">Grid รูปภาพง่ายๆไตล์ GAP-FOTO for Facebook</div>
          </div>

          <div className="tool-group">
            <label className="label"></label>
            <div className="uploader">
              <input id="file" type="file" accept="image/*" onChange={onFile} />
              <label htmlFor="file" className="btn pill primary">เลือกไฟล์</label>
              <span className="filename">{fileUrl ? "เลือกรูปแล้ว" : "ไม่ได้เลือกไฟล์"}</span>
            </div>
          </div>

          <div className="tool-group">
            <label className="label">เลือกรูปแบบ</label>
            <div className="chips">
              {TEMPLATES.map(t => (
                <button key={t.key} className={`chip ${tpl.key===t.key?"active":""}`} onClick={()=>setTpl(t)}>
                  <span>{t.label}</span>
                  {t.badge && <em>{t.badge}</em>}
                </button>
              ))}
            </div>
          </div>

          <div className="tool-group sliders">
            <label className="label">ปรับแสงสี</label>
            <div className="row"><span>ซูม</span><input type="range" min={0.5} max={3} step={0.01} value={zoom} onChange={e=>setZoom(parseFloat(e.target.value))}/><b>{zoom.toFixed(2)}×</b></div>
            <div className="row"><span>เลื่อน X</span><input type="range" min={-800} max={800} step={1} value={offX} onChange={e=>setOffX(parseInt(e.target.value))}/><b>{offX}px</b></div>
            <div className="row"><span>เลื่อน Y</span><input type="range" min={-800} max={800} step={1} value={offY} onChange={e=>setOffY(parseInt(e.target.value))}/><b>{offY}px</b></div>
            <div className="row"><span>Exposure</span><input type="range" min={-2} max={2} step={0.01} value={exp} onChange={e=>setExp(parseFloat(e.target.value))}/><b>{exp.toFixed(2)}ev</b></div>
            <div className="row"><span>Contrast</span><input type="range" min={-100} max={100} step={1} value={contrast} onChange={e=>setContrast(parseInt(e.target.value))}/><b>{contrast}</b></div>
            <div className="row"><span>Saturation</span><input type="range" min={0} max={2} step={0.01} value={sat} onChange={e=>setSat(parseFloat(e.target.value))}/><b>{sat.toFixed(2)}×</b></div>
            <div className="row"><span>Temp</span><input type="range" min={-100} max={100} step={1} value={temp} onChange={e=>setTemp(parseInt(e.target.value))}/><b>{temp}</b></div>
            <div className="row"><span>Tint</span><input type="range" min={-100} max={100} step={1} value={tint} onChange={e=>setTint(parseInt(e.target.value))}/><b>{tint}</b></div>
            <div className="actions">
              <button className="btn ghost" onClick={resetView}>รีเซ็ตมุมมอง</button>
              <button className="btn glow" disabled={!img} onClick={exportAll}>Confirm &amp; ดาวน์โหลด (.zip)</button>
            </div>
          </div>

          {/* ⬇⬇⬇ เพิ่มแผงข้อความไว้ใต้ปุ่ม Confirm (ย่อ/ขยายได้) */}
          <div className={`tool-collapsible ${textPanelOpen ? "open" : ""}`}>
            <div className="tool-collapsible__head">
              <span className="label">ข้อความบนภาพ</span>
              <button
                className="btn pill mini"
                onClick={() => setTextPanelOpen(v => !v)}
                aria-expanded={textPanelOpen}
              >
                {textPanelOpen ? "ย่อ" : "ขยาย"}
              </button>
            </div>

            {textPanelOpen && (
              <div className="tool-collapsible__body">
                <input
                  className="input full"
                  placeholder="พิมพ์ข้อความที่ต้องการ..."
                  value={text}
                  onChange={e => setText(e.target.value)}
                />

                <div className="text-grid">
                  <select className="font-select" value={font} onChange={e=>setFont(e.target.value)}>
                    {FONT_OPTIONS.map(f => (<option key={f} value={f}>{f}</option>))}
                  </select>

                  <select value={fontWeight} onChange={e=>setFontWeight(e.target.value as any)}>
                    <option value="400">Regular</option>
                    <option value="700">Bold</option>
                  </select>

                  <input
                    type="number"
                    min={8}
                    max={300}
                    value={fontSize}
                    onChange={e=>setFontSize(parseInt(e.target.value)||42)}
                    title="ขนาดตัวอักษร"
                  />

                  <input
                    type="color"
                    value={textColor}
                    onChange={e=>setTextColor(e.target.value)}
                    className="color-chip"
                    title="สีตัวอักษร"
                  />
                </div>

                <div className="row">
                  <span>ตำแหน่ง X</span>
                  <input
                    type="range"
                    min={-800}
                    max={1200}
                    step={1}
                    value={textX}
                    onChange={e=>setTextX(parseInt(e.target.value))}
                  />
                  <b>{textX}px</b>
                </div>

                <div className="row">
                  <span>ตำแหน่ง Y</span>
                  <input
                    type="range"
                    min={-600}
                    max={1200}
                    step={1}
                    value={textY}
                    onChange={e=>setTextY(parseInt(e.target.value))}
                  />
                  <b>{textY}px</b>
                </div>
              </div>
            )}
          </div>
          {/* ⬆⬆⬆ จบแผงข้อความใต้ Confirm */}
        </section>

        <section className="stage">
          {/* ❌ ลบแผงแบบลอยมุมขวาบนออก (เดิม) */}

          <div className="card">
            <div ref={hostRef}>
              <canvas ref={previewRef} className="canvas" />
            </div>
            {!img && <p className="hint">อัปโหลดภาพ → ปรับแสงสี/ข้อความ → ยืนยันตัดเป็นไฟล์ .zip</p>}
          </div>

          {results.length>0 && (
            <div className="thumbs">
              {results.map((r,i)=>(<img key={i} src={r} className="thumb" alt={`result-${i}`} />))}
            </div>
          )}
        </section>
      </div>

      <footer className="footer">© {new Date().getFullYear()} GAP-FOTO | สร้างเพื่อช่างภาพ ติดต่อตามผลงานได้ที่ Facebook Anucha Kam</footer>
    </div>
  );
};

export default App;
