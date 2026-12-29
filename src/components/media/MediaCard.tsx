"use client";
import { useState } from "react";
import { Download, ExternalLink, ImageIcon, Pencil, Maximize2, AlertCircle, X } from "lucide-react";
import { isReferenceUrl } from "@/lib/policy";

export type MediaFile = {url: string; mime_type: string; role?: string};
export type MediaArtifact = {id: string; files?: MediaFile[]; demo?: boolean};
export function ImageTile({file, demo, onEdit}: {file: MediaFile; demo?: boolean; onEdit?: (url: string) => void}) {
  const [expanded, setExpanded] = useState(false);
  const [broken, setBroken] = useState(false);
  const [notice, setNotice] = useState("");
  if (!isReferenceUrl(file.url) || !file.mime_type.startsWith("image/")) return null;
  async function download() {
    try {
      const response = await fetch(file.url, {credentials: "same-origin"});
      if (!response.ok) throw new Error();
      const url = URL.createObjectURL(await response.blob());
      const a = document.createElement("a");
      a.href = url; a.download = "creativeflow." + (file.mime_type.includes("png") ? "png" : file.mime_type.includes("webp") ? "webp" : "jpg");
      a.click(); setTimeout(() => URL.revokeObjectURL(url), 3000);
    } catch { setNotice("Download unavailable. Open the image to save it from your browser."); }
  }
  return <div className="media-tile">
    {broken ? <div className="media-broken"><AlertCircle size={24}/> Image link expired or unavailable.</div> :
      <button className="media-preview" onClick={() => setExpanded(true)} aria-label="Preview generated image">
        {/* fal-hosted generated media must preserve its original URL */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={file.url} alt={demo ? "Previously saved demo image" : "Generated creative image"} onError={() => setBroken(true)} loading="lazy"/>
        <span className="preview-icon"><Maximize2 size={16}/></span>
      </button>}
    <div className="media-actions">
      <span className="media-label"><ImageIcon size={14}/>{demo ? "Sample" : "Image"}</span>
      {!demo && onEdit && <button className="mini-button" onClick={() => onEdit(file.url)}><Pencil size={14}/> Edit</button>}
      <button className="mini-button" onClick={download}><Download size={14}/> Save</button>
      <a className="icon-button" href={file.url} target="_blank" rel="noreferrer" aria-label="Open image"><ExternalLink size={15}/></a>
    </div>
    {notice && <p className="media-notice" role="status">{notice}</p>}
    {expanded && <div className="lightbox" role="dialog" aria-modal="true" aria-label="Image preview" onClick={() => setExpanded(false)} onKeyDown={event => {if (event.key === "Escape") setExpanded(false);}}>
      <button autoFocus className="lightbox-close" onClick={() => setExpanded(false)} aria-label="Close preview"><X size={24}/></button>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={file.url} alt="Full-size generated image" onClick={e => e.stopPropagation()}/>
    </div>}
  </div>;
}
export default function MediaCard({artifact, onEdit}: {artifact: MediaArtifact; onEdit?: (url: string) => void}) {
  return <div className="media-grid">{artifact.files?.filter(file => file.mime_type.startsWith("image/")).map((file, index) =>
    <ImageTile key={artifact.id + index} file={file} demo={artifact.demo} onEdit={onEdit}/>)}</div>;
}
