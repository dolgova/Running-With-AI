
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { 
  Terminal, 
  CheckCircle2, 
  Search, 
  Play, 
  Zap, 
  ArrowRight, 
  BrainCircuit, 
  Database, 
  RefreshCcw, 
  Target, 
  Wand2, 
  Layers, 
  PlusCircle, 
  Trash2, 
  FolderOpen, 
  Workflow, 
  Code2, 
  Copy, 
  TerminalSquare, 
  Lock, 
  Monitor, 
  SearchCode, 
  Box, 
  HardDrive, 
  Eye, 
  Settings, 
  Edit3, 
  Send, 
  FileSearch, 
  Check, 
  Download, 
  Github, 
  Cloud, 
  Cpu, 
  ShieldCheck, 
  Layout, 
  Activity, 
  Globe, 
  Container, 
  BarChart4,
  Compass,
  FileText,
  ChevronRight,
  User as UserIcon,
  AlertCircle,
  ShieldAlert,
  MessageSquare
} from 'lucide-react';
import { 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  AreaChart, 
  Area 
} from 'recharts';
import { GoogleGenAI } from "@google/genai";

// --- Types ---
type UserRole = 'Developer' | 'DevOps' | 'Data Scientist' | 'General';
type Pattern = 'A' | 'B' | 'C' | 'D' | 'U';

interface DiscoveryResponse {
  outcome: string;
  user: string;
  decisionType: string;
  risk: string;
  autonomy: string;
}

interface ProjectFile {
  name: string;
  description: string;
  content: string;
  language: string;
}

interface Proposal {
  title: string;
  pattern: Pattern;
  reasoning: string;
  stack: string[];
  architectureMarkdown: string;
  phases: string[];
  riskGovernance: string;
  valueStatement: string;
}

interface SavedProject {
  id: string;
  name: string;
  role: string;
  pattern: Pattern;
  proposal: Proposal;
  files: ProjectFile[];
  createdAt: string;
}

// --- Constants ---
const OUTCOME_OPTIONS = [
  "Answer questions from data or documents",
  "Automate operational or DevOps tasks",
  "Investigate incidents and perform root-cause analysis",
  "Orchestrate complex multi-step workflows",
  "Something else (free text)"
];

const USER_OPTIONS = ["Developer", "DevOps / SRE", "Support / Operations", "Business user", "External customers"];
const DECISION_OPTIONS = ["Provide explanations or answers", "Recommend next actions", "Execute actions using tools", "Coordinate multiple systems or steps"];
const RISK_OPTIONS = ["Low — informational only", "Medium — human review before action", "High — could affect production systems"];
const AUTONOMY_OPTIONS = ["Informational only (read-only)", "Recommendations with human approval", "Semi-automated actions via tools", "Fully autonomous workflows"];

const SYSTEM_INSTRUCTION = `You are a Technical Solution Architect AI. Your goal is to transform vague user intent into a production-ready system architecture.
Core logic: Intent → Problem Type → Risk & Autonomy → Architecture Pattern (A/B/C/D) → Tool Stack → Solution Design.

Patterns:
A: RAG Knowledge Assistant (LlamaIndex focus)
B: Agentic Automation (MCP focus)
C: AI-Ops / Autonomous RCA (LlamaIndex + MCP focus)
D: AI Workflow / Business Process (Orchestration focus)`;

// --- AI Setup ---
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

const parseAIJSON = (text: string) => {
  try {
    const sanitized = text.replace(/```json\n?|```/g, '').trim();
    return JSON.parse(sanitized);
  } catch (e) {
    console.error("JSON Parse Error:", e, "Raw Text:", text);
    throw new Error("Architecture synthesis failed. Please try again.");
  }
};

const Dashboard: React.FC = () => {
  const [projects, setProjects] = useState<SavedProject[]>(() => {
    const saved = localStorage.getItem('mcp_architect_v3');
    return saved ? JSON.parse(saved) : [];
  });
  const [activeProjectId, setActiveProjectId] = useState<string | null>(projects[0]?.id || null);
  const [activeTab, setActiveTab] = useState<'designer' | 'arch' | 'sdk'>(projects.length > 0 ? 'arch' : 'designer');
  
  // Discovery State
  const [discoveryStep, setDiscoveryStep] = useState(0);
  const [responses, setResponses] = useState<DiscoveryResponse>({
    outcome: '', user: '', decisionType: '', risk: '', autonomy: ''
  });
  const [customOutcome, setCustomOutcome] = useState('');
  
  const [proposal, setProposal] = useState<Proposal | null>(null);
  const [isArchitecting, setIsArchitecting] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [selectedFileIndex, setSelectedFileIndex] = useState(0);

  const activeProject = useMemo(() => projects.find(p => p.id === activeProjectId) || null, [projects, activeProjectId]);

  useEffect(() => {
    localStorage.setItem('mcp_architect_v3', JSON.stringify(projects));
  }, [projects]);

  const handleDiscoveryChoice = (choice: string) => {
    const fields: (keyof DiscoveryResponse)[] = ['outcome', 'user', 'decisionType', 'risk', 'autonomy'];
    setResponses(prev => ({ ...prev, [fields[discoveryStep]]: choice }));
    if (discoveryStep < 4) {
      setDiscoveryStep(prev => prev + 1);
    } else {
      generateSolutionDesign({ ...responses, autonomy: choice });
    }
  };

  const generateSolutionDesign = async (finalResponses: DiscoveryResponse) => {
    setIsArchitecting(true);
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-3-pro-preview',
        contents: `Discovery Transcript: ${JSON.stringify(finalResponses)}. 
        Classify into Pattern A, B, C, or D. Provide a full Technical Solution Design.
        
        Output strictly as JSON:
        {
          "title": "Project Name",
          "pattern": "A|B|C|D",
          "reasoning": "Why this pattern fits",
          "stack": ["Tool 1", "Tool 2"],
          "architectureMarkdown": "Describe the high-level diagram components",
          "phases": ["MVP Step", "Scaling Step"],
          "riskGovernance": "Governance considerations",
          "valueStatement": "Expected business value"
        }`,
        config: { 
          systemInstruction: SYSTEM_INSTRUCTION,
          responseMimeType: "application/json",
          thinkingConfig: { thinkingBudget: 15000 }
        }
      });

      setProposal(parseAIJSON(response.text || '{}'));
    } catch (e) {
      console.error(e);
    } finally {
      setIsArchitecting(false);
    }
  };

  const finalizeBoilerplate = async () => {
    if (!proposal) return;
    setIsGenerating(true);
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-3-pro-preview',
        contents: `Solution Design: ${JSON.stringify(proposal)}. 
        Generate the 100% Local multi-file boilerplate (LlamaIndex-MCP style).
        Must include mcp_server.py, engine logic (index_engine.py or similar), and requirements.txt.
        
        Output strictly as JSON:
        {
          "files": [
            { "name": "mcp_server.py", "description": "Server Entry", "content": "Code...", "language": "python" },
            { "name": "index_engine.py", "description": "Core Logic", "content": "Code...", "language": "python" },
            { "name": "requirements.txt", "description": "Deps", "content": "Deps...", "language": "text" }
          ]
        }`,
        config: { 
          systemInstruction: SYSTEM_INSTRUCTION,
          responseMimeType: "application/json",
          thinkingConfig: { thinkingBudget: 25000 }
        }
      });

      const data = parseAIJSON(response.text || '{}');
      // Fix: Used the 'responses' state variable instead of the undefined 'finalResponses'.
      const newProject: SavedProject = {
        id: crypto.randomUUID(),
        name: proposal.title,
        role: responses.user,
        pattern: proposal.pattern,
        proposal: proposal,
        files: data.files,
        createdAt: new Date().toISOString()
      };
      
      setProjects(prev => [newProject, ...prev]);
      setActiveProjectId(newProject.id);
      setActiveTab('arch');
      setProposal(null);
      setDiscoveryStep(0);
    } catch (e) {
      console.error(e);
    } finally {
      setIsGenerating(false);
    }
  };

  const downloadProjectFile = (file: ProjectFile) => {
    const blob = new Blob([file.content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = file.name;
    link.click();
  };

  return (
    <div className="flex h-screen bg-[#0a0b0e] text-slate-200 font-sans overflow-hidden">
      {/* Sidebar */}
      <aside className="w-80 border-r border-slate-800 bg-[#0c0e12] flex flex-col shadow-2xl z-20">
        <div className="p-8 border-b border-slate-800/50">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-indigo-600 rounded-xl shadow-lg">
              <Compass size={20} className="text-white" />
            </div>
            <div>
              <h1 className="font-black text-sm tracking-tighter text-white uppercase">Architect Studio</h1>
              <p className="text-[9px] text-indigo-400 font-mono tracking-widest uppercase font-bold">Solution Discovery AI</p>
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto custom-scrollbar p-6 space-y-8">
          <button 
            onClick={() => { setActiveTab('designer'); setProposal(null); setDiscoveryStep(0); }}
            className={`w-full flex items-center gap-3 px-5 py-3.5 rounded-2xl transition-all text-sm font-bold border ${activeTab === 'designer' ? 'bg-indigo-600 border-indigo-500 text-white shadow-xl' : 'bg-slate-900/50 border-slate-800 hover:bg-slate-800 text-slate-400'}`}
          >
            <MessageSquare size={18} /> Discovery Session
          </button>

          <div className="space-y-4">
            <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest px-2 opacity-50">Active Blueprints</div>
            <div className="space-y-2">
              {projects.map(p => (
                <div 
                  key={p.id}
                  onClick={() => { setActiveProjectId(p.id); setActiveTab('arch'); }}
                  className={`group w-full flex flex-col gap-1 px-5 py-4 rounded-2xl cursor-pointer transition-all border ${activeProjectId === p.id ? 'bg-indigo-600/10 border-indigo-500/30 ring-1 ring-indigo-500/20' : 'bg-transparent border-transparent hover:bg-slate-800/40'}`}
                >
                  <div className="flex justify-between items-center">
                    <span className={`text-xs font-bold truncate pr-6 ${activeProjectId === p.id ? 'text-indigo-400' : 'text-slate-300'}`}>{p.name}</span>
                    <span className="text-[8px] bg-slate-800 px-1.5 py-0.5 rounded text-indigo-400 font-black">P-{p.pattern}</span>
                  </div>
                  <span className="text-[9px] text-slate-500 uppercase font-mono tracking-tight">{p.role} Architecture</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {activeProject && (
          <div className="p-6 border-t border-slate-800 bg-slate-900/20">
            <nav className="bg-[#08090b] rounded-2xl grid grid-cols-2 gap-1 p-1 border border-slate-800/50">
              <MiniTab active={activeTab === 'arch'} icon={<Layers size={14} />} label="Design" onClick={() => setActiveTab('arch')} />
              <MiniTab active={activeTab === 'sdk'} icon={<Code2 size={14} />} label="Code" onClick={() => setActiveTab('sdk')} />
            </nav>
          </div>
        )}
      </aside>

      {/* Main Container */}
      <main className="flex-1 overflow-y-auto bg-[#0a0b0e] relative custom-scrollbar">
        {activeTab === 'designer' && (
          <div className="max-w-4xl mx-auto p-12 lg:p-20 space-y-12 animate-in fade-in">
            {!proposal ? (
              <div className="space-y-12">
                <header className="space-y-4 text-center">
                  <div className="inline-block p-4 bg-indigo-500/10 rounded-3xl text-indigo-500 mb-4 border border-indigo-500/20"><BrainCircuit size={48} /></div>
                  <h2 className="text-5xl font-black text-white tracking-tighter uppercase">Discovery Session</h2>
                  <p className="text-slate-400 text-lg max-w-xl mx-auto">I am your Senior Solution Architect. Let's define your mission.</p>
                </header>

                <div className="bg-[#111318] border border-slate-800 rounded-[3rem] p-12 shadow-2xl relative overflow-hidden">
                  <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-600/5 rounded-full blur-[100px] -mr-32 -mt-32" />
                  
                  {isArchitecting ? (
                    <div className="flex flex-col items-center justify-center py-20 space-y-6">
                      <RefreshCcw size={48} className="text-indigo-500 animate-spin" />
                      <p className="text-xl font-bold text-slate-300">Architecting Your Solution...</p>
                      <p className="text-slate-500 text-sm animate-pulse">Classifying patterns A-D based on discovery data.</p>
                    </div>
                  ) : (
                    <div className="space-y-10 animate-in slide-in-from-bottom-4">
                      <div className="space-y-4">
                        <span className="text-[10px] font-black text-indigo-400 uppercase tracking-[0.3em]">Step {discoveryStep + 1} of 5</span>
                        <h3 className="text-3xl font-black text-white tracking-tight">
                          {discoveryStep === 0 && "What outcome are you primarily trying to achieve?"}
                          {discoveryStep === 1 && "Who will mainly use this system?"}
                          {discoveryStep === 2 && "What should the AI primarily do?"}
                          {discoveryStep === 3 && "What is the impact if the AI makes a mistake?"}
                          {discoveryStep === 4 && "How autonomous should the AI be?"}
                        </h3>
                      </div>

                      <div className="grid grid-cols-1 gap-4">
                        {(discoveryStep === 0 ? OUTCOME_OPTIONS : 
                          discoveryStep === 1 ? USER_OPTIONS :
                          discoveryStep === 2 ? DECISION_OPTIONS :
                          discoveryStep === 3 ? RISK_OPTIONS :
                          AUTONOMY_OPTIONS).map((option, idx) => (
                          <button 
                            key={idx}
                            onClick={() => handleDiscoveryChoice(option)}
                            className="w-full text-left p-6 rounded-2xl bg-[#08090b] border border-slate-800 hover:border-indigo-500 hover:bg-indigo-500/5 transition-all group flex items-center justify-between"
                          >
                            <span className="text-slate-300 font-bold group-hover:text-white">{option}</span>
                            <ArrowRight size={18} className="text-slate-700 group-hover:text-indigo-500 transition-colors" />
                          </button>
                        ))}
                      </div>

                      {discoveryStep === 0 && (
                        <div className="space-y-4 pt-4 border-t border-slate-800/50">
                          <p className="text-xs font-bold text-slate-500 uppercase">Or provide custom context:</p>
                          <textarea 
                            value={customOutcome}
                            onChange={(e) => setCustomOutcome(e.target.value)}
                            placeholder="Describe your unique outcome goal here..."
                            className="w-full h-32 bg-slate-900/50 border border-slate-800 rounded-xl p-6 text-sm outline-none focus:border-indigo-500"
                          />
                          {customOutcome.trim() && (
                            <button onClick={() => handleDiscoveryChoice(customOutcome)} className="bg-indigo-600 text-white px-8 py-3 rounded-xl font-bold">Use Custom Outcome</button>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-12 animate-in fade-in">
                <header className="flex justify-between items-start">
                  <div className="space-y-2">
                    <div className="flex items-center gap-3">
                      <span className="px-3 py-1 bg-indigo-500/20 text-indigo-400 text-[10px] font-black rounded-full border border-indigo-500/20">PATTERN {proposal.pattern} CLASSIFIED</span>
                      <h2 className="text-4xl font-black text-white tracking-tighter uppercase">{proposal.title}</h2>
                    </div>
                    <p className="text-slate-400 font-medium">Proposal drafted by AI Solution Architect</p>
                  </div>
                  <button onClick={() => setProposal(null)} className="text-slate-500 hover:text-white transition-colors"><RefreshCcw size={20} /></button>
                </header>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
                   <div className="lg:col-span-8 space-y-8">
                      <ArchitectureSection title="Problem Summary & Reasoning" icon={<FileSearch size={20}/>}>
                         <p className="text-lg text-slate-300 leading-relaxed font-medium mb-6">{proposal.reasoning}</p>
                         <div className="p-8 bg-indigo-500/5 rounded-3xl border border-indigo-500/10">
                            <h4 className="text-xs font-black text-indigo-400 uppercase tracking-widest mb-4">Architecture Blueprint</h4>
                            <p className="text-slate-400 font-mono text-sm leading-relaxed whitespace-pre-wrap">{proposal.architectureMarkdown}</p>
                         </div>
                      </ArchitectureSection>

                      <ArchitectureSection title="Technology Stack" icon={<Layers size={20}/>}>
                         <div className="flex flex-wrap gap-4">
                            {proposal.stack.map(s => (
                              <div key={s} className="px-5 py-3 bg-slate-900 border border-slate-800 rounded-2xl text-slate-300 font-bold text-xs shadow-xl">{s}</div>
                            ))}
                         </div>
                      </ArchitectureSection>

                      <ArchitectureSection title="Safety & Governance" icon={<ShieldCheck size={20}/>}>
                         <p className="text-slate-400 italic text-lg leading-relaxed">{proposal.riskGovernance}</p>
                      </ArchitectureSection>
                   </div>

                   <div className="lg:col-span-4 space-y-8">
                      <div className="bg-[#111318] border border-slate-800 p-8 rounded-[2.5rem] space-y-8 shadow-2xl">
                         <div className="space-y-2">
                            <h4 className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Implementation Phases</h4>
                            <div className="space-y-4 pt-4">
                               {proposal.phases.map((p, i) => (
                                 <div key={i} className="flex gap-4">
                                    <div className="w-6 h-6 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-[10px] font-black text-indigo-400 shrink-0">{i+1}</div>
                                    <p className="text-sm text-slate-300 font-medium">{p}</p>
                                 </div>
                               ))}
                            </div>
                         </div>
                         <div className="h-px bg-slate-800" />
                         <div className="space-y-2">
                            <h4 className="text-[10px] font-black text-indigo-400 uppercase tracking-widest">Value Statement</h4>
                            <p className="text-lg text-white font-black leading-tight">{proposal.valueStatement}</p>
                         </div>
                      </div>

                      <button 
                        onClick={finalizeBoilerplate}
                        disabled={isGenerating}
                        className="w-full bg-indigo-600 hover:bg-indigo-500 text-white py-6 rounded-3xl font-black text-lg flex items-center justify-center gap-3 shadow-xl transition-all shadow-indigo-900/20 active:scale-95"
                      >
                        {isGenerating ? <RefreshCcw size={24} className="animate-spin" /> : <Wand2 size={24} />}
                        {isGenerating ? "Generating Files..." : "Generate Boilerplate"}
                      </button>
                   </div>
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'arch' && activeProject && (
          <div className="max-w-6xl mx-auto p-12 lg:p-20 space-y-16 animate-in fade-in">
             <header className="space-y-4">
                <div className="flex items-center gap-4">
                  <div className="p-4 bg-indigo-500/10 rounded-3xl text-indigo-400 border border-indigo-500/20"><Layers size={32} /></div>
                  <h2 className="text-4xl font-black text-white tracking-tighter uppercase">Pattern {activeProject.pattern} Solution</h2>
                </div>
                <p className="text-slate-400 text-lg leading-relaxed font-medium">Design & Reasoning Strategy</p>
             </header>

             <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
                <div className="lg:col-span-8 space-y-12">
                  <div className="bg-[#111318] border border-slate-800 p-12 rounded-[3.5rem] space-y-8">
                     <h3 className="text-[11px] font-black text-slate-500 uppercase tracking-widest">Architectural Logic</h3>
                     <p className="text-xl text-slate-300 leading-relaxed font-medium">{activeProject.proposal.reasoning}</p>
                  </div>
                  <div className="bg-[#0c0e12] border border-slate-800 p-12 rounded-[3.5rem] font-mono text-sm text-indigo-400/80 leading-relaxed whitespace-pre-wrap">
                     {activeProject.proposal.architectureMarkdown}
                  </div>
                </div>
                <div className="lg:col-span-4 space-y-8">
                   <div className="bg-indigo-600/5 border border-indigo-500/20 p-10 rounded-[2.5rem] space-y-6">
                      <h4 className="text-[10px] font-black text-indigo-400 uppercase tracking-widest flex items-center gap-2"><Lock size={12}/> Governance</h4>
                      <p className="text-sm text-slate-400 italic leading-relaxed">{activeProject.proposal.riskGovernance}</p>
                   </div>
                   <div className="bg-slate-900 border border-slate-800 p-10 rounded-[2.5rem] space-y-6">
                      <h4 className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Primary User</h4>
                      <p className="text-2xl text-white font-black">{activeProject.role}</p>
                   </div>
                </div>
             </div>
          </div>
        )}

        {activeTab === 'sdk' && activeProject && (
          <div className="max-w-7xl mx-auto p-12 lg:p-20 space-y-12 animate-in fade-in">
             <header className="flex justify-between items-center">
                <div className="space-y-2">
                   <h2 className="text-4xl font-black text-white tracking-tighter uppercase">Boilerplate Bundle</h2>
                   <p className="text-slate-400 font-medium">Multi-file local project structure</p>
                </div>
                <div className="flex gap-4">
                  <button onClick={() => activeProject.files.forEach(f => downloadProjectFile(f))} className="bg-indigo-600 px-6 py-4 rounded-2xl font-black flex items-center gap-2 transition-all hover:bg-indigo-500">
                    <Download size={18}/> Download Bundle
                  </button>
                  <button onClick={() => {
                    const bundle = activeProject.files.map(f => `### FILE: ${f.name}\n${f.content}\n\n`).join('');
                    navigator.clipboard.writeText(bundle);
                    alert("Bundle copied!");
                  }} className="bg-slate-800 px-6 py-4 rounded-2xl font-black flex items-center gap-2 transition-all hover:bg-slate-700">
                    <Github size={18}/> Copy for Gist
                  </button>
                </div>
             </header>

             <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
                <div className="lg:col-span-3 bg-[#0c0e12] border border-slate-800 rounded-3xl p-6 space-y-2">
                   <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest px-2 mb-4">Project Explorer</p>
                   {activeProject.files.map((f, i) => (
                     <button 
                       key={f.name}
                       onClick={() => setSelectedFileIndex(i)}
                       className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all text-sm font-bold border ${selectedFileIndex === i ? 'bg-indigo-600/10 border-indigo-500/30 text-indigo-400' : 'bg-transparent border-transparent text-slate-500 hover:bg-slate-800/50'}`}
                     >
                       {f.name.endsWith('.py') ? <Terminal size={14}/> : <FileText size={14}/>}
                       {f.name}
                       {selectedFileIndex === i && <ChevronRight size={14} className="ml-auto"/>}
                     </button>
                   ))}
                </div>
                <div className="lg:col-span-9 bg-[#111318] border border-slate-800 rounded-[3rem] overflow-hidden shadow-2xl">
                   <div className="p-8 bg-slate-900/40 border-b border-slate-800 flex justify-between items-center">
                      <div className="space-y-1">
                         <span className="text-indigo-400 font-mono font-bold text-lg">{activeProject.files[selectedFileIndex].name}</span>
                         <p className="text-[10px] text-slate-500 uppercase font-black tracking-widest">{activeProject.files[selectedFileIndex].description}</p>
                      </div>
                      <button onClick={() => { navigator.clipboard.writeText(activeProject.files[selectedFileIndex].content); alert("File copied!"); }} className="p-3 bg-slate-800 hover:bg-slate-700 rounded-xl text-slate-400 border border-slate-700"><Copy size={16}/></button>
                   </div>
                   <div className="p-10 bg-[#08090b]">
                      <pre className="font-mono text-sm text-indigo-300/80 leading-relaxed overflow-x-auto custom-scrollbar">
                         {activeProject.files[selectedFileIndex].content}
                      </pre>
                   </div>
                </div>
             </div>
          </div>
        )}
      </main>

      <style>{`
        .custom-scrollbar::-webkit-scrollbar { width: 4px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: #1e293b; border-radius: 20px; }
        @keyframes fadeIn { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: translateY(0); } }
        .animate-in { animation: fadeIn 0.6s cubic-bezier(0.16, 1, 0.3, 1) forwards; }
      `}</style>
    </div>
  );
};

const ArchitectureSection: React.FC<{ title: string; icon: React.ReactNode; children: React.ReactNode }> = ({ title, icon, children }) => (
  <div className="bg-[#111318] border border-slate-800 p-12 rounded-[3.5rem] space-y-8 shadow-xl transition-all hover:bg-slate-900/60 group">
    <div className="flex items-center gap-4">
      <div className="p-3 bg-indigo-500/10 rounded-2xl text-indigo-500 group-hover:bg-indigo-600 group-hover:text-white transition-all">{icon}</div>
      <h3 className="text-[11px] font-black text-slate-500 uppercase tracking-[0.4em]">{title}</h3>
    </div>
    <div>{children}</div>
  </div>
);

const MiniTab: React.FC<{ active: boolean; icon: React.ReactNode; label: string; onClick: () => void }> = ({ active, icon, label, onClick }) => (
  <button 
    onClick={onClick}
    className={`flex flex-col items-center justify-center py-4 rounded-xl gap-1.5 transition-all ${active ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-500 hover:text-slate-300 hover:bg-slate-800/50'}`}
  >
    {icon}
    <span className="text-[8px] font-black uppercase tracking-widest">{label}</span>
  </button>
);

const container = document.getElementById('root');
if (container) {
  const root = createRoot(container);
  root.render(<Dashboard />);
}
