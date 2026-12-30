"use client";

import { useEffect, useRef, useState } from "react";
import { Bookmark, Wallet, Palette, LogOut, Camera, Aperture, ArrowUp, Check, ChevronDown, CircleAlert, ImageIcon, Images, Loader2, Menu, MessageCircle, Plus, RefreshCcw, Sparkles, Upload, WandSparkles, X, Trash2, Link2, PanelLeftClose, Square, ChevronRight, Settings2, Copy, CheckCircle2 } from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import MediaCard, { ImageTile } from "@/components/media/MediaCard";
import CameraCapture from "@/components/media/CameraCapture";
import SkillsPanel from "@/components/studio/SkillsPanel";
import type { SavedSkill, SkillDraft } from "@/lib/saved-skills";
import type { RequestAllowance } from "@/lib/request-allowance";
import {readWorkspace,saveWorkspace} from "@/lib/workspace-client";
import {brandPrompt,emptyBrand, type BrandKit} from "@/lib/creative-brief";
import BriefEditor from "@/components/studio/BriefEditor";
import BrandPanel from "@/components/studio/BrandPanel";
import BillingPanel from "@/components/studio/BillingPanel";
import AgentQuestions, {type AgentAnswer} from "@/components/agent/AgentQuestions";
import { observeAgent, answerAgent, cancelAgent, type AgentResult, type Reference } from "@/lib/agent-client";
import { requestImageGeneration } from "@/lib/image-client";
import { createConversation, loadConversations, saveConversations, generateTitle, type Conversation, type ChatMessage } from "@/lib/chat-storage";
import { ASPECT_RATIOS, CREATIVE_STYLES, IMAGE_MODELS, EDIT_MODELS, DEFAULT_MODEL } from "@/lib/models";
import { isReferenceUrl, MAX_REFERENCE_BYTES } from "@/lib/policy";

type Mode = "agent" | "image" | "edit";
type Config = {imageEnabled: boolean; agentEnabled: boolean; allowance: Omit<RequestAllowance,"scope">&{scope:"server-instance"|"cloud";globalRemaining?:number};cloud?:boolean;account?:string;billingEnabled?:boolean;previewOnly?:boolean};
const ideas = [
  {name: "Product campaign", desc: "A refined studio product shot", prompt: "Create a premium product photograph of a minimalist amber perfume bottle on a travertine pedestal, warm directional sunlight, luxury editorial photography.", icon: Aperture, theme: "campaign"},
  {name: "Concept art", desc: "Build an atmospheric world", prompt: "Create a cinematic concept image of a modern observatory nestled in misty mountains at sunrise, soft natural light and rich detail.", icon: ImageIcon, theme: "concept"},
  {name: "Brand visuals", desc: "Explore an original visual identity", prompt: "Create a sophisticated editorial poster for an imaginary botanical skincare brand, sculptural green leaves, ivory paper, restrained typography.", icon: Sparkles, theme: "brand"},
  {name: "Refine an image", desc: "Upload or reuse a reference", prompt: "Transform the reference into a premium editorial photograph with soft natural lighting. Preserve the subject.", icon: WandSparkles, theme: "edit"},
];
const modes = [{id:"agent", name:"Creative Agent", icon:Sparkles},{id:"image",name:"Image Studio",icon:ImageIcon},{id:"edit",name:"Edit image",icon:WandSparkles}] as const;

export default function Home() {
  const [chats, setChats] = useState<Conversation[]>([]);
  const [active, setActive] = useState<string>();
  const [ready, setReady] = useState(false);
  const [config, setConfig] = useState<Config>();
  const [mode, setMode] = useState<Mode>("agent");
  const [prompt, setPrompt] = useState("");
  const [model, setModel] = useState<string>(DEFAULT_MODEL);
  const [ratio, setRatio] = useState("1:1");
  const [style, setStyle] = useState("");
  const [reference, setReference] = useState<Reference>();
  const [preview, setPreview] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [storageWarning, setStorageWarning] = useState(false);
  const [sidebar, setSidebar] = useState(true);
  const [view, setView] = useState<"chat" | "gallery" | "skills" | "wallet" | "brand">("chat");
  const [skillDraft, setSkillDraft] = useState<SkillDraft>();
  const [selectedSkill,setSelectedSkill]=useState<SavedSkill>();
  const [skills,setSkills]=useState<SavedSkill[]>([]);
  const [brand,setBrand]=useState<BrandKit>(emptyBrand);
  const [useBrand,setUseBrand]=useState(false);
  const [syncing,setSyncing]=useState(false);
  const [retrySync,setRetrySync]=useState(0);
  const savedProjects=useRef(new Map<string,string>());
  const syncQueue=useRef<Promise<void>>(Promise.resolve());
  const deleting=useRef(new Set<string>());

  const [showSettings, setShowSettings] = useState(false);
  const [showUrl, setShowUrl] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [url, setUrl] = useState("");
  const [copied, setCopied] = useState("");
  const lock = useRef(false);
  const abort = useRef<AbortController | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const textarea = useRef<HTMLTextAreaElement>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const pendingCancel = useRef(false);

  useEffect(() => {
    let disposed=false;
    async function initialize(){
      try{
        const r=await fetch("/api/config",{cache:"no-store"});
        if(r.status===401){window.location.replace("/login");return;}
        if(!r.ok)throw new Error("Unable to check configuration.");
        const cfg:Config=await r.json();
        const stored=cfg.cloud?await readWorkspace():{projects:loadConversations(),skills:[],brand:undefined};
        if(disposed)return;
        savedProjects.current=new Map(stored.projects.map(c=>[c.id,JSON.stringify(c)]));
        setConfig(cfg);setChats(stored.projects);setActive(stored.projects[0]?.id);
        setSkills(stored.skills);setBrand(stored.brand||emptyBrand);
        if(!cfg.cloud){try{setBrand(JSON.parse(localStorage.getItem("creativeflow-brand-v1")||"null")||emptyBrand);}catch{}}
        if(!cfg.agentEnabled)setMode("image");
        setReady(true);
        if(new URLSearchParams(window.location.search).has("checkout")){setView("wallet");window.history.replaceState({},"","/");}
      }catch(e){if(!disposed)setError(e instanceof Error?e.message:"Unable to load workspace. Reload to retry.");}
    }
    void initialize();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if(window.innerWidth<850)setSidebar(false);
    return()=>{disposed=true;};
  }, []);
  useEffect(()=>{
    if(!ready)return;
    if(!config?.cloud){
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setStorageWarning(!saveConversations(chats));return;
    }
    const timer=setTimeout(()=>{
      const dirty=chats.filter(c=>!deleting.current.has(c.id)&&savedProjects.current.get(c.id)!==JSON.stringify(c));
      if(!dirty.length)return;
      setSyncing(true);
      syncQueue.current=syncQueue.current.catch(()=>{}).then(async()=>{
        for(const project of dirty){
          if(deleting.current.has(project.id))continue;
          await saveWorkspace({action:"save",project});
          savedProjects.current.set(project.id,JSON.stringify(project));
        }
      }).then(()=>setStorageWarning(false)).catch(()=>setStorageWarning(true)).finally(()=>setSyncing(false));
    },busy?750:100);
    return()=>clearTimeout(timer);
  },[chats,ready,config?.cloud,busy,retrySync]);
  useEffect(() => {
    if (reference?.file) {
      const object = URL.createObjectURL(reference.file);
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setPreview(object);
      return () => URL.revokeObjectURL(object);
    }
    setPreview(reference?.url ?? "");
  }, [reference]);
  const chat = chats.find(item => item.id === active);
  const latestImage = chat?.messages.flatMap(message => (message.artifacts ?? [])
    .filter(artifact => !artifact.demo).flatMap(artifact => artifact.files ?? []))
    .filter(file => isReferenceUrl(file.url) && file.mime_type.startsWith("image/")).at(-1);
  const pending = chat?.agent?.pendingInputs?.filter(item => item.status === "pending") ?? [];
  const recoverable = Boolean(chat?.responseId && chat?.agent && !["finished","waiting_for_input"].includes(chat.agent.phase ?? ""));
  const enabled = mode === "agent" ? config?.agentEnabled : config?.imageEnabled;
  const allowance = config?.allowance;
  const exhausted = Boolean(allowance && (!allowance.configured || allowance.remaining===0 || allowance.globalRemaining===0));
  const gallery = chats.flatMap(c => c.messages.flatMap(m => (m.artifacts ?? []).filter(a => !a.demo).flatMap(a =>
    (a.files ?? []).filter(f => isReferenceUrl(f.url) && f.mime_type.startsWith("image/")).map((file, i) => ({key: c.id+m.id+a.id+i, file, title:c.title, chatId:c.id})))));
  const scrollKey = chat?.messages.length;
  const phase = chat?.agent?.phase;
  useEffect(() => {bottom.current?.scrollIntoView({block:"end", behavior: "instant"});}, [active, scrollKey, phase, busy]);
  function update(id: string, change: (chat: Conversation) => Conversation) {
    setChats(previous => previous.map(c => c.id === id ? {...change(c), updatedAt:new Date().toISOString()} : c));
  }
  async function refreshAllowance() {
    try {
      const response = await fetch("/api/config", {cache:"no-store"});
      if (response.ok) setConfig(await response.json());
      else if (response.status===401) window.location.replace("/login");
    } catch { /* The server still validates all requests. */ }
  }
  function loadSkill(skill: SavedSkill) {
    setSelectedSkill(undefined);
    if (lock.current) return;
    setMode(skill.mode);
    setModel(skill.model ?? (skill.mode==="edit"?EDIT_MODELS[0].id:DEFAULT_MODEL));
    setRatio(skill.ratio ?? "1:1"); setStyle(skill.style ?? "");
    if (skill.mode==="image") setReference(undefined);
    setPrompt(skill.prompt.slice(0,5000));setView("chat");setError("");
    setTimeout(()=>textarea.current?.focus(),50);
  }
  function openSkills(draft?: SkillDraft) {
    if (lock.current) return;
    setSkillDraft(draft);setView("skills");
    if (window.innerWidth<850) setSidebar(false);
  }
  function chooseMode(newMode: Mode) {
    if (lock.current) return;
    setMode(newMode); setError("");
    if (newMode === "image") {setModel(DEFAULT_MODEL); setReference(undefined);}
    if (newMode === "edit") setModel(EDIT_MODELS[0].id);
  }
  async function signOut() {
    if (lock.current||syncing) return;
    try {
      const response = await fetch("/api/auth/logout", {method:"POST"});
      if (response.ok || response.status===401) window.location.replace("/login");
      else setError("Unable to sign out. Please try again.");
    } catch {setError("Unable to sign out. Please check your connection.");}
  }
  function newChat() {
    if (lock.current) return;
    setActive(undefined); setPrompt(""); setReference(undefined); setError(""); setView("chat");
    if (window.innerWidth < 850) setSidebar(false);
  }
  function openChat(id: string) {
    if (lock.current) return;
    setActive(id); setView("chat"); setError(""); setPrompt(""); setReference(undefined);
    if (window.innerWidth < 850) setSidebar(false);
  }
  async function removeChat(id: string) {
    if (lock.current || !window.confirm("Delete this conversation?")) return;
    deleting.current.add(id);
    try {
      if(config?.cloud){await syncQueue.current;await saveWorkspace({action:"delete",id});}
      savedProjects.current.delete(id);setChats(previous=>previous.filter(c=>c.id!==id));
      if(active===id)newChat();
    }catch{deleting.current.delete(id);setError("Could not delete this project.");}
  }
  async function storeSkills(items:SavedSkill[]){await saveWorkspace({action:"skills",skills:items});setSkills(items);}
  async function storeBrand(value:BrandKit){
    if(config?.cloud)await saveWorkspace({action:"brand",brand:value});
    else localStorage.setItem("creativeflow-brand-v1",JSON.stringify(value));
    setBrand(value);
  }
  function selectFile(file?: File) {
    if (!file || lock.current) return;
    if (!["image/jpeg","image/png","image/webp"].includes(file.type) || file.size > MAX_REFERENCE_BYTES || !file.size) {
      setError("Choose a JPG, PNG, or WebP file under 3 MB."); return;
    }
    if (mode === "image") chooseMode("edit");
    setReference({file}); setError(""); setShowUrl(false);
  }
  function addUrl() {
    if (!isReferenceUrl(url.trim())) {setError("Enter a fal-hosted HTTPS image URL or upload a file."); return;}
    if (mode === "image") chooseMode("edit");
    setReference({url:url.trim()}); setUrl(""); setShowUrl(false); setError("");
  }
  function editImage(url: string) {
    if (lock.current) return;
    chooseMode("edit"); setReference({url}); setPrompt(""); setView("chat");
    setTimeout(() => textarea.current?.focus(), 50);
  }
  function applySnapshot(cid: string, mid: string, data: AgentResult) {
    update(cid, c => ({...c, mode:"live", conversationId:data.conversationId ?? c.conversationId,
      responseId:data.responseId ?? c.responseId, responseMessageId:mid, agent:data,
      messages:c.messages.map((m,i) => data.referenceArchiveUrl&&c.messages[i+1]?.id===mid?{...m,beforeUrl:data.referenceArchiveUrl}:m.id === mid ? {...m, content:data.outputText || (data.phase === "finished" ? (data.artifacts?.length ? "Here’s your image." : "The agent returned no text or images.") : ""), artifacts:data.artifacts ?? [], isError:!data.success} : m)}));
    if (!data.success) setError(data.error || "The agent request did not complete.");
    else if(data.archiveWarning)setError("Cloud archiving failed for some media. Save the result before its link expires.");
  }
  function begin() {lock.current = true; setBusy(true); setError(""); pendingCancel.current = false; abort.current = new AbortController();}
  function end() {lock.current = false; setBusy(false); abort.current = null; void refreshAllowance();}
  async function send() {
    const content = prompt.trim();
    const effective=useBrand?brandPrompt(content,brand):content;
    if(effective.length>5000){setError("Shorten your prompt or brand guidelines to stay within 5,000 characters.");return;}
    if (!ready || !content || lock.current || !enabled || exhausted) return;
    if (pending.length || recoverable) {setError("Answer, resume, or cancel the current Agent task first."); return;}
    if (mode === "edit" && !reference) {setError("Attach the image you want to edit."); return;}
    const c = chat ?? createConversation();
    const cid = c.id, mid = crypto.randomUUID();
    const user: ChatMessage = {id:crypto.randomUUID(), role:"user", content, referenceName:reference?.file?.name || (reference?.url ? "Reference image" : undefined)};
    const assistant: ChatMessage = {id:mid, role:"assistant", content:""};
    const updated = {...c, title:c.messages.length ? c.title : generateTitle(content), messages:[...c.messages,user,assistant], updatedAt:new Date().toISOString(), ...(mode === "agent" ? {agent:undefined,responseId:undefined,responseMessageId:mid} : {})};
    setChats(previous => [updated, ...previous.filter(item => item.id !== cid)]);
    setActive(cid); setView("chat"); setPrompt("");
    const attached = reference; setReference(undefined);
    begin();
    try {
      if (mode === "agent") {
        await observeAgent({action:"run",prompt:effective,conversationId:c.mode === "live" ? c.conversationId : undefined}, data => applySnapshot(cid,mid,data), attached, abort.current?.signal);
      } else {
        const selectedModel = model;
        const data = await requestImageGeneration({prompt:effective,model:selectedModel,aspectRatio:ratio,style}, attached);
        if(data.archiveWarning)setError("Image ready, but cloud archiving failed. Save the result before its provider link expires.");
        const title = [...IMAGE_MODELS,...EDIT_MODELS].find(m=>m.id===selectedModel)?.name ?? selectedModel;
        update(cid, old=>({...old,messages:old.messages.map(m=>m.id===mid?{...m,content:mode==="edit"?"Your edited image is ready.":"Your image is ready.",model:title,duration:data.duration,beforeUrl:data.beforeUrl,artifacts:data.images.map((image,i)=>({id:mid+i,files:[{url:image.url,mime_type:image.content_type ?? "image/jpeg"}]}))}:m)}));
      }
    } catch (err) {
      if (!pendingCancel.current) {
        const message = err instanceof Error ? err.message : "Request failed.";
        setError(message);
        update(cid, old=>({...old,messages:old.messages.map(m=>m.id===mid && !m.content && !m.artifacts?.length ? {...m,content:"Unable to finish this request.",isError:true}:m)}));
      }
    } finally {end();}
  }
  async function continueAgent(answer?: {id:string; value:AgentAnswer}) {
    if (lock.current || !chat?.responseId || !chat.responseMessageId) return;
    if (exhausted && answer && !(answer.value.kind==="approval"&&answer.value.decision==="reject")) {
      setError("No available credits or shared budget. Reject or observe the existing task without starting new work."); return;
    }
    const cid=chat.id, mid=chat.responseMessageId, rid=chat.responseId;
    begin();
    try {
      if (answer) await answerAgent(rid,answer.id,answer.value,data=>applySnapshot(cid,mid,data),abort.current?.signal);
      else await observeAgent({action:"resume",responseId:rid},data=>applySnapshot(cid,mid,data),undefined,abort.current?.signal);
    } catch(err) {if (!pendingCancel.current) setError(err instanceof Error?err.message:"Unable to resume the task.");}
    finally {end();}
  }
  async function stopAgent() {
    if (!chat?.responseId || !chat.responseMessageId) return;
    pendingCancel.current = true;
    abort.current?.abort();
    try { const result=await cancelAgent(chat.responseId); applySnapshot(chat.id,chat.responseMessageId,result); }
    catch(err) {setError(err instanceof Error?err.message:"Unable to cancel on the provider.");}
  }
  async function copy(text:string,id:string) {
    try {await navigator.clipboard.writeText(text);setCopied(id);setTimeout(()=>setCopied(""),1700);}
    catch {setError("Clipboard unavailable.");}
  }
  const modelOptions = mode === "edit" ? EDIT_MODELS : IMAGE_MODELS;

  return <div className="studio-shell">
    {sidebar && <><button className="sidebar-shade" onClick={()=>setSidebar(false)} aria-label="Close navigation"/><aside className="studio-sidebar">
      <div className="brand"><span className="brand-mark"><Aperture size={26}/></span><div><strong>CreativeFlow<span> AI</span></strong><small>Creative workspace</small></div><button className="icon-button close-sidebar" onClick={()=>setSidebar(false)} aria-label="Hide navigation"><PanelLeftClose size={18}/></button></div>
      <button className="new-chat gold-button" onClick={newChat} disabled={busy}><Plus size={19}/> New project</button>
      <nav className="nav-list" aria-label="Workspace">
        <button className={view==="chat"?"nav-active":""} onClick={()=>setView("chat")}><MessageCircle size={19}/> Studio</button>
        <button className={view==="gallery"?"nav-active":""} onClick={()=>setView("gallery")}><Images size={19}/> My creations <span className="nav-count">{gallery.length}</span></button>
        <button className={view==="skills"?"nav-active":""} disabled={busy} onClick={()=>openSkills()}><Bookmark size={19}/> Creative skills</button>
        <button disabled={busy||!ready} className={view==="brand"?"nav-active":""} onClick={()=>setView("brand")}><Palette size={19}/> Brand kit</button>
        {config?.cloud&&<button disabled={busy} className={view==="wallet"?"nav-active":""} onClick={()=>setView("wallet")}><Wallet size={19}/> Credits & billing</button>}
      </nav>
      <div className="history-label">Recent projects</div>
      <div className="history-list">{chats.length===0?<p className="history-empty">Your conversations will appear here.</p>:chats.map(c=><div key={c.id} className={"history-row "+(c.id===active&&view==="chat"?"history-active":"")}>
        <button title={c.title} disabled={busy} onClick={()=>openChat(c.id)}><MessageCircle size={15}/><span>{c.title}</span></button>
        <button className="delete-chat" disabled={busy} onClick={()=>removeChat(c.id)} aria-label={"Delete "+c.title}><Trash2 size={15}/></button>
      </div>)}</div>
      {allowance&&<div className="cf-allowance" title="Workspace credits; not fal account balance">
        <div className="cf-allowance-head"><span>Request credits</span><strong>{allowance.remaining}{config?.cloud?"":"/"+allowance.limit}</strong></div>
        <div className="cf-allowance-track"><span style={{width:(allowance.limit?Math.min(100,allowance.remaining/allowance.limit*100):0)+"%"}}/></div>
        <p>{config?.cloud?("Shared budget: "+allowance.globalRemaining+" attempts left."): "Generation and new Agent submissions use attempts. Resets on restart."}</p>{config?.cloud&&<button className="mini-button cf-credit-button" onClick={()=>setView("wallet")}>Manage credits</button>}
      </div>}
      <div className="sidebar-bottom"><span className="account-icon">CF</span><div><strong title={config?.account}>{config?.account||"Evaluator"} workspace</strong><small>{config?.cloud?(syncing?"Saving…":storageWarning?"Sync failed":"Private · cloud history"):"Private · local history"}</small></div><button className="icon-button cf-logout" disabled={busy||syncing} onClick={signOut} aria-label="Sign out" title="Sign out"><LogOut size={18}/></button></div>
    </aside></>}
    <main className="studio-main">
      <header className="studio-header"><div className="header-left">{!sidebar&&<button className="icon-button" aria-label="Show navigation" onClick={()=>setSidebar(true)}><Menu size={22}/></button>}<span className="header-title">{view==="skills"?"Creative skills":view==="gallery"?"My creations":view==="wallet"?"Credit wallet":view==="brand"?"Brand kit":chat?.title || "Creative studio"}</span></div>
        <div className="header-right">{allowance&&!sidebar&&<span className="cf-quota-pill" title="Request credits on this server instance">{allowance.remaining}{config?.cloud?"":"/"+allowance.limit} credits</span>}<span className={"status-pill "+(config?.imageEnabled||config?.agentEnabled?"status-live":"")}><i/>{!config?"Connecting":config.previewOnly?"Explore workspace":config.imageEnabled||config.agentEnabled?"Live workspace":"Not configured"}</span><button className="icon-button mobile-new" onClick={newChat} disabled={busy} aria-label="New project"><Plus size={20}/></button></div>
      </header>
      {storageWarning&&view!=="chat"&&<div className="error-banner">Cloud sync failed. <button onClick={()=>setRetrySync(n=>n+1)} className="mini-button">Retry sync</button></div>}
      {view==="wallet"?<BillingPanel balance={allowance?.remaining||0} globalRemaining={allowance?.globalRemaining} enabled={!!config?.billingEnabled} previewOnly={config?.previewOnly} onRefresh={refreshAllowance}/>:view==="brand"?<BrandPanel brand={brand} onSave={storeBrand}/>:view==="skills" ? <SkillsPanel draft={skillDraft} onUse={skill=>skill.preset?setSelectedSkill(skill):loadSkill(skill)} disabled={busy||!ready} cloud={config?.cloud} initialSkills={skills} onSave={storeSkills}/> : view==="gallery" ? <section className="gallery-area reveal"><div className="gallery-heading"><h1>My creations</h1><p>Images from your conversations. Reopen, save, or refine them.</p></div>
        {gallery.length?<div className="gallery-grid">{gallery.map(item=><div key={item.key}><ImageTile file={item.file} onEdit={url=>{openChat(item.chatId);editImage(url);}}/><button className="gallery-caption" disabled={busy} onClick={()=>openChat(item.chatId)}>{item.title}<ChevronRight size={15}/></button></div>)}</div>:<div className="empty-gallery"><Images size={36}/><h2>No creations yet</h2><p>Generate your first image to build your collection.</p><button className="gold-button" onClick={()=>setView("chat")}>Go to studio</button></div>}
      </section>:<>
      <div className="thread" aria-live="off">
        {!chat?.messages.length ? <section className="welcome reveal">
          <div className="hero-mark"><Aperture size={42} strokeWidth={1.2}/></div>
          <h1>Imagine freely.<br/><em>Create beautifully.</em></h1>
          <p className="hero-description">{config?.previewOnly?"Explore creative workflows, prepare prompts and save your brand kit. Live generation is reserved for evaluation accounts.":"From the first idea to the final image. Create, refine and explore with your AI creative partner."}</p>
          <div className="idea-grid">{ideas.map((idea,index)=><button key={idea.name} className={"idea-card "+idea.theme} disabled={busy} onClick={()=>{if(index===3)chooseMode("edit");setPrompt(idea.prompt);if(index===0)setStyle("Product Photography");textarea.current?.focus();}}>
            <div className="idea-symbol"><idea.icon size={22}/></div><div><h2>{idea.name}</h2><p>{idea.desc}</p></div><ChevronRight size={17} className="idea-arrow"/>
          </button>)}</div>
        </section> : <section className="messages">
          {chat.messages.map(message=><article key={message.id} className={"message "+message.role}>
            {message.role==="assistant"&&<div className="assistant-icon"><Aperture size={20}/></div>}
            <div className="message-content">
              {message.role==="assistant"&&<div className="message-label">{message.model??"CreativeFlow"} {message.duration!==undefined&&<span>· {(message.duration/1000).toFixed(1)}s</span>}</div>}
              {message.referenceName&&<div className="reference-label"><ImageIcon size={15}/>{message.referenceName}</div>}
              {message.role==="user"&&message.beforeUrl&&<ImageTile file={{url:message.beforeUrl,mime_type:"image/jpeg"}} onEdit={editImage}/>}
              {message.content&&(message.role==="assistant"?<div className="markdown"><ReactMarkdown remarkPlugins={[remarkGfm]}>{message.content}</ReactMarkdown></div>:<p className="user-text">{message.content}</p>)}
              {message.id===chat.responseMessageId&&chat.agent?.phase==="finished"&&message.artifacts?.length ? <div className="mt-2 flex items-center gap-2 text-xs text-emerald-300"><CheckCircle2 size={15}/> Generation complete</div> : null}
              {message.beforeUrl&&message.artifacts?.[0]?.files?.[0]&&<details className="cf-comparison"><summary>Compare original and edited image</summary><div><figure>{/* Images are authenticated or provider-hosted; no optimization proxy. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={message.beforeUrl} alt="Original reference"/><figcaption>Before</figcaption></figure><figure>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={message.artifacts[0].files[0].url} alt="Edited result"/><figcaption>After</figcaption></figure></div></details>}
              {message.artifacts?.map(artifact=><MediaCard key={artifact.id} artifact={artifact} onEdit={editImage}/>)}
              {message.content&&<button className="copy-message" onClick={()=>copy(message.content,message.id)} aria-label="Copy message">{copied===message.id?<Check size={13}/>:<Copy size={13}/>}</button>}
            </div>
          </article>)}
          {chat.agent?.plans?.map(plan=><div className="plan-card" key={plan.id}><strong>{plan.title || "Generation plan"}</strong>{plan.steps.map(step=><div key={step.id}><span>{step.label}</span><small>{step.endpoint_id || "Model not specified"}</small></div>)}</div>)}
          {chat.agent?.operations?.length? <div className="operation-list" aria-live="polite">{chat.agent.operations.map(op=><div key={op.id} className="operation"><span>{op.status==="completed"?<CheckCircle2 size={16}/>:op.status==="in_progress"?<Loader2 className="spin" size={16}/>:<CircleAlert size={16}/>}</span><div>{op.name}<small>{op.progress?.message || op.status.replace("_"," ")}</small></div></div>)}</div>:null}
          {pending.map(item=><div className="input-card" key={item.id}><AgentQuestions request={item} disabled={busy} onAnswer={value=>continueAgent({id:item.id,value})}/>{item.kind==="approval"&&<p className="subtle-note">Approval permits one explicitly approved image-model step. Provider credits may be used.</p>}</div>)}
          {busy&&<div className="processing" role="status"><Loader2 size={18} className="spin"/><div><strong>{mode==="agent"?"Creative Agent is working":"Creating your image"}</strong><small>Updates appear here as the provider responds.</small></div>{chat.responseId&&recoverable&&<button className="mini-button" onClick={stopAgent}><Square size={13}/> Cancel task</button>}</div>}
          {!busy&&recoverable&&<div className="processing"><RefreshCcw size={18}/><div><strong>Task may still be running</strong><small>Reconnect without submitting a new generation.</small></div><button className="mini-button" onClick={()=>continueAgent()}>Resume</button><button className="mini-button" onClick={stopAgent}>Cancel task</button></div>}
          <div ref={bottom}/>
        </section>}
      </div>
      <footer className="composer-wrap">
        {error&&<div className="error-banner" role="alert"><CircleAlert size={17}/><span>{error}</span><button className="icon-button" onClick={()=>setError("")} aria-label="Dismiss error"><X size={16}/></button></div>}
        {storageWarning&&<div className="error-banner"><CircleAlert size={16}/> History storage is unavailable. <button className="mini-button" onClick={()=>setRetrySync(n=>n+1)}>Retry save</button></div>}
        <div className="composer"
          onDragOver={event => {if (event.dataTransfer.types.includes("Files")) event.preventDefault();}}
          onDrop={event => {if (event.dataTransfer.files.length) {event.preventDefault(); selectFile(event.dataTransfer.files[0]);}}}
          onPaste={event => {const file = Array.from(event.clipboardData.files).find(item => item.type.startsWith("image/")) ?? Array.from(event.clipboardData.items).find(item => item.kind === "file" && item.type.startsWith("image/"))?.getAsFile(); if (file) {event.preventDefault(); selectFile(file);}}}>
          <div className="composer-top"><div className="mode-tabs" role="group" aria-label="Creation mode">{modes.map(item=><button key={item.id} className={mode===item.id?"selected":""} disabled={busy} onClick={()=>chooseMode(item.id)}><item.icon size={16}/><span>{item.name}</span></button>)}</div>
            {mode!=="agent"&&<button className="icon-button" aria-label="Generation settings" aria-expanded={showSettings} onClick={()=>setShowSettings(!showSettings)}><Settings2 size={19}/></button>}
          </div>
          {mode!=="agent"&&<div className="settings-row"><label className="select-pill"><span>Model</span><select disabled={busy} value={model} onChange={e=>setModel(e.target.value)}>{modelOptions.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</select><ChevronDown size={13}/></label>
            {showSettings&&<><label className="select-pill"><span>Ratio</span><select value={ratio} disabled={busy} onChange={e=>setRatio(e.target.value)}>{ASPECT_RATIOS.map(r=><option key={r.id} value={r.id}>{r.id}</option>)}</select></label><label className="select-pill"><span>Style</span><select value={style} disabled={busy} onChange={e=>setStyle(e.target.value)}><option value="">Auto</option>{CREATIVE_STYLES.map(s=><option key={s}>{s}</option>)}</select></label></>}
          </div>}
          {mode==="edit"&&!reference&&<div className="flex flex-wrap items-center gap-2 pt-3 text-xs text-zinc-400">
            <span>Choose the image to edit:</span>
            {latestImage&&<button className="mini-button" disabled={busy} onClick={()=>{setReference({url:latestImage.url});setError("");}}>Use last image</button>}
            <button className="mini-button" disabled={busy} onClick={()=>fileInput.current?.click()}>Upload image</button>
          </div>}
          {reference&&<div className="attachment">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {preview&&<img src={preview} alt="Attached reference"/>}<div><strong>{reference.file?.name || "Reference image"}</strong><small>Sent to fal when you submit</small></div><button className="icon-button" disabled={busy} onClick={()=>setReference(undefined)} aria-label="Remove reference"><X size={16}/></button></div>}
          {showUrl&&<div className="url-row"><input value={url} onChange={e=>setUrl(e.target.value)} placeholder="https://…fal.media/…" aria-label="Image URL" onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();addUrl();}}}/><button className="mini-button" onClick={addUrl}>Attach</button><button className="icon-button" onClick={()=>setShowUrl(false)} aria-label="Close URL input"><X size={16}/></button></div>}
          <textarea ref={textarea} rows={3} value={prompt} maxLength={5000} onChange={e=>setPrompt(e.target.value)} placeholder={mode==="edit"?"Describe the change you want…":mode==="agent"?"Describe what you want to create…":"Describe your image, style and details…"} aria-label="Creative prompt" onKeyDown={e=>{if(e.key==="Enter"&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();void send();}}}/>
          {brand.name&&<label className="cf-check cf-brand-toggle"><input type="checkbox" checked={useBrand} onChange={e=>setUseBrand(e.target.checked)}/> Apply {brand.name} brand kit</label>}
          <div className="composer-actions"><div className="attach-tools"><button className="icon-button" disabled={busy||!prompt.trim()} onClick={()=>openSkills({name:"",mode,prompt,model,ratio,style})} aria-label="Save prompt as skill" title="Save prompt as skill"><Bookmark size={18}/></button><input ref={fileInput} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={e=>{selectFile(e.target.files?.[0]);e.target.value="";}}/><button className="icon-button" disabled={busy} onClick={()=>fileInput.current?.click()} aria-label="Upload reference image" title="Upload image"><Upload size={18}/></button><button className="icon-button" disabled={busy} onClick={()=>setCameraOpen(true)} aria-label="Take a photo" title="Take a photo"><Camera size={19}/></button><button className="icon-button" disabled={busy} onClick={()=>setShowUrl(!showUrl)} aria-label="Attach image URL" title="Attach fal-hosted URL"><Link2 size={19}/></button><span className="key-hint">Upload, paste, or drop an image</span></div>
            <button className="gold-button send-button" disabled={!ready||!prompt.trim()||busy||!enabled||exhausted||pending.length>0||recoverable||(mode==="edit"&&!reference)} onClick={send} aria-label={mode==="agent"?"Send message":mode==="edit"?"Edit image":"Generate image"}>{busy?<Loader2 size={19} className="spin"/>:<><span>{mode==="agent"?"Send":mode==="edit"?"Edit":"Generate"}</span><ArrowUp size={19}/></>}</button></div>
        </div>
        <p className="footer-note">{config?.previewOnly ? "Explore creative skills and save your brand kit. Live AI requests require evaluation access." : exhausted ? (config?.cloud?"No credits or shared evaluation budget remaining. Check your wallet.":"Request allowance exhausted or not configured.") : !enabled ? (config?"This mode is not enabled on the server.":"Checking live access…") : mode==="agent"?"Powered by fal Agent SDK · Review generation plans before approving.":"One real image per request · Uses workspace fal credits."}</p>
      </footer>
      </>}
    </main>
    {selectedSkill&&<BriefEditor skill={selectedSkill} onClose={()=>setSelectedSkill(undefined)} onUse={loadSkill}/>}
    {cameraOpen && <CameraCapture onCapture={selectFile} onClose={()=>setCameraOpen(false)}/>}
  </div>;
}
