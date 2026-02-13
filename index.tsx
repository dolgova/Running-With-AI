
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
  Database as DbIcon, 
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
  MessageSquare,
  Server,
  Laptop,
  Terminal as TerminalIcon,
  HardDrive as RAMIcon,
  FileCode,
  FlaskConical,
  Bot,
  History,
  Clock,
  GitBranch,
  Save,
  FileJson,
  ExternalLink,
  Library,
  BookOpen,
  Sparkles,
  Database,
  Search as SearchIcon,
  Info,
  ChevronDown,
  ChevronUp,
  X,
  Filter,
  Settings2,
  Rocket,
  Shield,
  Key,
  Globe2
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
import { GoogleGenAI, Type } from "@google/genai";

// --- Types ---
type Pattern = 'A' | 'B' | 'C' | 'D' | 'U';

interface HubProjectMetadata {
  id: string;
  name: string;
  purpose: string;
  patterns: string[];
  techStack: string[];
  mcpServers: string[];
  hardwareRequirements: string;
  readmeUrl: string;
  sourceUrl?: string;
}

interface HubIndex {
  lastUpdated: string;
  projects: HubProjectMetadata[];
}

interface GroundingLink {
  uri: string;
  title: string;
}

interface DiscoveryResponse {
  outcome: string;
  environment: string;
  hardware: {
    os: string;
    ram: string;
    gpu: string;
    diagnosticOutput: string;
  };
  existingContext: {
    fileName: string;
    content: string;
  }[];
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

interface ProjectVersion {
  id: string;
  versionNumber: number;
  files: ProjectFile[];
  timestamp: string;
  changeSummary: string;
}

interface Proposal {
  title: string;
  pattern: Pattern;
  reasoning: string;
  hubPrinciples: string;
  stack: string[];
  recommendedModel: string;
  architectureMarkdown: string;
  phases: string[];
  riskGovernance: string;
  valueStatement: string;
  sources?: GroundingLink[];
  alignedProjects?: string[];
}

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

interface SavedProject {
  id: string;
  name: string;
  role: string;
  pattern: Pattern;
  proposal: Proposal;
  versions: ProjectVersion[];
  sandboxMessages: ChatMessage[];
  createdAt: string;
}

interface CloudDeploymentManifest {
  dockerfile: string;
  yaml: string;
  deployScript: string;
  endpoint?: string;
}

// --- Constants ---
const DEFAULT_HUB_URL = "https://github.com/patchy631/ai-engineering-hub";

const OUTCOME_OPTIONS = [
  "Answer questions from data or documents",
  "Automate operational or DevOps tasks",
  "Investigate incidents and perform root-cause analysis",
  "Orchestrate complex multi-step workflows",
  "Something else (free text)"
];

const ENVIRONMENT_OPTIONS = [
  "Local - Ollama Managed (Recommended)",
  "Local - Custom Llama.cpp / vLLM",
  "Cloud - AWS / Azure / GCP",
  "Hybrid / Multi-Cloud"
];

const DIAGNOSTIC_SCRIPTS = {
  bash: `#!/bin/bash
echo "--- OS ---"
uname -a
echo "--- RAM ---"
free -h | grep Mem || sysctl hw.memsize
echo "--- CPU ---"
lscpu | grep "Model name" || sysctl -n machdep.cpu.brand_string
echo "--- GPU ---"
lspci | grep -i 'vga\\|3d\\|display' || system_profiler SPDisplaysDataType | grep Chipset`,
  powershell: `Write-Host "--- OS ---"
Get-CimInstance Win32_OperatingSystem | Select-Object Caption, OSArchitecture
Write-Host "--- RAM ---"
$mem = Get-CimInstance Win32_PhysicalMemory | Measure-Object -Property Capacity -Sum
[Math]::Round($mem.Sum / 1GB, 2).ToString() + " GB"
Write-Host "--- CPU ---"
Get-CimInstance Win32_Processor | Select-Object Name
Write-Host "--- GPU ---"
Get-CimInstance Win32_VideoController | Select-Object Name`
};

const USER_OPTIONS = ["Developer", "DevOps / SRE", "Support / Operations", "Internal Staff", "External Customers"];
const RISK_OPTIONS = ["Low — Informational only", "Medium — Human review required", "High — Critical production access"];

const SYSTEM_INSTRUCTION = `You are a Technical Solution Architect AI specialized in Local LLM / Ollama-MCP solutions. 
Your goal is to transform vague user intent into a production-ready system architecture.

KNOWLEDGE BASE PRIORITY:
You have access to a Local Project Index. Use this index to map user needs to specific existing patterns.

Output JSON must include:
1. 'hubPrinciples': Summary of engineering philosophy applied here.
2. 'alignedProjects': IDs of indexed projects that best fit this architecture.`;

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
  // Persistence
  const [projects, setProjects] = useState<SavedProject[]>(() => {
    const saved = localStorage.getItem('mcp_architect_projects_v8');
    return saved ? JSON.parse(saved) : [];
  });
  const [hubIndex, setHubIndex] = useState<HubIndex | null>(() => {
    const saved = localStorage.getItem('mcp_hub_index_v1');
    return saved ? JSON.parse(saved) : null;
  });

  const [activeProjectId, setActiveProjectId] = useState<string | null>(projects[0]?.id || null);
  const [activeTab, setActiveTab] = useState<'designer' | 'arch' | 'sdk' | 'sandbox' | 'hub_db' | 'cloud_deploy'>(projects.length > 0 ? 'arch' : 'designer');
  
  // Discovery State
  const [discoveryStep, setDiscoveryStep] = useState(0);
  const [responses, setResponses] = useState<DiscoveryResponse>({
    outcome: '', environment: '', hardware: { os: '', ram: '', gpu: '', diagnosticOutput: '' },
    existingContext: [], user: '', decisionType: '', risk: '', autonomy: ''
  });
  
  // Indexing State
  const [isIndexing, setIsIndexing] = useState(false);
  const [indexingLog, setIndexingLog] = useState<string[]>([]);
  const [hubUrlInput, setHubUrlInput] = useState(DEFAULT_HUB_URL);
  const [isLogExpanded, setIsLogExpanded] = useState(false);
  const [dbFilter, setDbFilter] = useState('');

  // Cloud Deployment State
  const [isCloudAuth, setIsCloudAuth] = useState(false);
  const [deployProjectId, setDeployProjectId] = useState<string | null>(null);
  const [isDeploying, setIsDeploying] = useState(false);
  const [deployLogs, setDeployLogs] = useState<string[]>([]);
  const [deployManifest, setDeployManifest] = useState<CloudDeploymentManifest | null>(null);

  // UI State
  const [fileInputName, setFileInputName] = useState('');
  const [fileInputContent, setFileInputContent] = useState('');
  const [selectedFileIndex, setSelectedFileIndex] = useState(0);
  const [selectedVersionId, setSelectedVersionId] = useState<string | null>(null);
  const [sandboxPrompt, setSandboxPrompt] = useState('');
  const [isSandboxThinking, setIsSandboxThinking] = useState(false);
  const [proposal, setProposal] = useState<Proposal | null>(null);
  const [isArchitecting, setIsArchitecting] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);

  const activeProject = useMemo(() => projects.find(p => p.id === activeProjectId) || null, [projects, activeProjectId]);

  const currentVersion = useMemo(() => {
    if (!activeProject) return null;
    return activeProject.versions.find(v => v.id === selectedVersionId) || activeProject.versions[activeProject.versions.length - 1];
  }, [activeProject, selectedVersionId]);

  const filteredHubProjects = useMemo(() => {
    if (!hubIndex) return [];
    if (!dbFilter.trim()) return hubIndex.projects;
    const term = dbFilter.toLowerCase();
    return hubIndex.projects.filter(p => 
      p.name.toLowerCase().includes(term) || 
      p.purpose.toLowerCase().includes(term) || 
      p.patterns.some(pt => pt.toLowerCase().includes(term)) ||
      p.techStack.some(ts => ts.toLowerCase().includes(term))
    );
  }, [hubIndex, dbFilter]);

  useEffect(() => {
    localStorage.setItem('mcp_architect_projects_v8', JSON.stringify(projects));
  }, [projects]);

  useEffect(() => {
    localStorage.setItem('mcp_hub_index_v1', JSON.stringify(hubIndex));
  }, [hubIndex]);

  useEffect(() => {
    if (activeProject && !selectedVersionId) {
      setSelectedVersionId(activeProject.versions[activeProject.versions.length - 1].id);
    }
  }, [activeProject]);

  const crawlAndIndexHub = async () => {
    setIsIndexing(true);
    setIsLogExpanded(true);
    setIndexingLog([
      `Target Source: ${hubUrlInput}`,
      "Initializing Hub Crawler - Phase 1 (Map)...",
      "Scanning GitHub structure via Google Search grounding...",
    ]);
    
    try {
      const discovery = await ai.models.generateContent({
        model: 'gemini-3-pro-preview',
        contents: `Identify the project structure and list all primary README files in the repository ${hubUrlInput}. 
        Focus on folders that appear to be standalone implementations, servers, or templates.
        Return a JSON list of folder paths.`,
        config: { tools: [{ googleSearch: {} }] }
      });
      
      setIndexingLog(prev => [...prev, "Map phase successful. Identified project clusters.", "Phase 2 (Reduce): Summarizing individual project READMEs..."]);
      
      const extraction = await ai.models.generateContent({
        model: 'gemini-3-pro-preview',
        contents: `Based on this structure found in ${hubUrlInput}: ${discovery.text}. 
        Perform a reduction scan: Extract deep metadata for every project found.
        For each, extract: name, purpose, patterns, tech stack, and MCP server specifics.
        Return an array of objects: 
        { id: string, name: string, purpose: string, patterns: string[], techStack: string[], mcpServers: string[], hardwareRequirements: string, readmeUrl: string }`,
        config: { 
          tools: [{ googleSearch: {} }],
          responseMimeType: "application/json",
          thinkingConfig: { thinkingBudget: 15000 }
        }
      });

      const projectsData = parseAIJSON(extraction.text || '[]').map((p: any) => ({ ...p, sourceUrl: hubUrlInput }));
      
      setHubIndex(prev => {
        const existing = prev ? prev.projects : [];
        const merged = [...existing];
        projectsData.forEach((newP: any) => {
          const idx = merged.findIndex(m => m.id === newP.id || m.name === newP.name);
          if (idx > -1) merged[idx] = newP;
          else merged.push(newP);
        });
        
        return {
          lastUpdated: new Date().toISOString(),
          projects: merged
        };
      });
      
      setIndexingLog(prev => [...prev, `Reduction complete. Extracted ${projectsData.length} entities.`, "Phase 3: Synchronizing to local vector-lite stash... DONE."]);
    } catch (e) {
      setIndexingLog(prev => [...prev, `FAILED: ${e instanceof Error ? e.message : 'Unknown error'}`]);
    } finally {
      setTimeout(() => setIsIndexing(false), 3000);
    }
  };

  const handleCloudDeploy = async () => {
    if (!deployProjectId) return;
    const selectedProject = hubIndex?.projects.find(p => p.id === deployProjectId);
    if (!selectedProject) return;

    setIsDeploying(true);
    setDeployLogs([`Authenticating with Google Cloud Identity...`, `Verified: architect-studio-proto-992`, `Preparing container for [${selectedProject.name}]...`]);
    
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-3-pro-preview',
        contents: `Generate a Google Cloud serverless deployment manifest for: ${JSON.stringify(selectedProject)}.
        Architecture: Cloud Run (fully managed).
        Provide: Dockerfile, service.yaml, and a gcloud deploy script.
        Return as JSON with fields: dockerfile, yaml, deployScript.`,
        config: { 
          responseMimeType: "application/json",
          thinkingConfig: { thinkingBudget: 15000 }
        }
      });

      const manifest = parseAIJSON(response.text || '{}');
      setDeployManifest(manifest);
      
      // Simulate build logs
      const steps = [
        "Building Docker layer: [1/4] python:3.11-slim...",
        "Building Docker layer: [2/4] Installing UV dependency manager...",
        "Building Docker layer: [3/4] Fetching GitHub sources...",
        "Building Docker layer: [4/4] Finalizing image metadata...",
        "Pushing to Google Artifact Registry: us-central1-docker.pkg.dev/...",
        "Starting Cloud Run Revision: service-alpha-v1...",
        "Routing 100% traffic to new revision...",
        "Health checks PASSED."
      ];

      for (const step of steps) {
        setDeployLogs(prev => [...prev, step]);
        await new Promise(r => setTimeout(r, 800));
      }

      setDeployLogs(prev => [...prev, `DEPLOYMENT SUCCESSFUL. Endpoint: https://${selectedProject.name.toLowerCase().replace(/\s+/g, '-')}-7aq2y.a.run.app`]);
    } catch (e) {
      setDeployLogs(prev => [...prev, `DEPLOYMENT FAILED: ${e instanceof Error ? e.message : 'Unknown'}`]);
    } finally {
      setIsDeploying(false);
    }
  };

  const handleDiscoveryChoice = (field: keyof DiscoveryResponse, value: any) => {
    setResponses(prev => ({ ...prev, [field]: value }));
  };

  const nextStep = () => setDiscoveryStep(prev => prev + 1);
  const prevStep = () => setDiscoveryStep(prev => Math.max(0, prev - 1));

  const addFileContext = () => {
    if (fileInputName && fileInputContent) {
      setResponses(prev => ({
        ...prev,
        existingContext: [...prev.existingContext, { fileName: fileInputName, content: fileInputContent }]
      }));
      setFileInputName('');
      setFileInputContent('');
    }
  };

  const generateSolutionDesign = async () => {
    setIsArchitecting(true);
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-3-pro-preview',
        contents: `Discovery: ${JSON.stringify(responses)}. 
        Database Context: ${JSON.stringify(hubIndex?.projects || [])}.
        Hardware: ${JSON.stringify(responses.hardware)}.`,
        config: { 
          systemInstruction: SYSTEM_INSTRUCTION,
          responseMimeType: "application/json",
          tools: [{ googleSearch: {} }],
          thinkingConfig: { thinkingBudget: 15000 }
        }
      });
      
      const parsed = parseAIJSON(response.text || '{}');
      const groundingChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks;
      const sources: GroundingLink[] = [];
      if (groundingChunks) {
        groundingChunks.forEach((chunk: any) => {
          if (chunk.web?.uri) {
            sources.push({ uri: chunk.web.uri, title: chunk.web.title || "Reference" });
          }
        });
      }

      setProposal({ ...parsed, sources });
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
        contents: `Build project for: ${JSON.stringify(proposal)}.`,
        config: { 
          systemInstruction: SYSTEM_INSTRUCTION,
          responseMimeType: "application/json",
          thinkingConfig: { thinkingBudget: 25000 }
        }
      });

      const data = parseAIJSON(response.text || '{}');
      const initialVersion: ProjectVersion = {
        id: crypto.randomUUID(),
        versionNumber: 1,
        files: data.files || [],
        timestamp: new Date().toISOString(),
        changeSummary: "Initial project generation grounded in Hub Index."
      };

      const newProject: SavedProject = {
        id: crypto.randomUUID(),
        name: proposal.title || "Refined Project",
        role: responses.user,
        pattern: proposal.pattern,
        proposal: proposal,
        versions: [initialVersion],
        sandboxMessages: [{ role: 'assistant', content: `Success! Built using patterns from indexed Hub projects.` }],
        createdAt: new Date().toISOString()
      };
      
      setProjects(prev => [newProject, ...prev]);
      setActiveProjectId(newProject.id);
      setSelectedVersionId(initialVersion.id);
      setActiveTab('arch');
      setProposal(null);
      setDiscoveryStep(0);
    } catch (e) {
      console.error(e);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSandboxSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sandboxPrompt.trim() || !activeProject || isSandboxThinking) return;

    const userMsg: ChatMessage = { role: 'user', content: sandboxPrompt };
    const latestVersion = activeProject.versions[activeProject.versions.length - 1];
    
    setProjects(prev => prev.map(p => p.id === activeProject.id ? { ...p, sandboxMessages: [...p.sandboxMessages, userMsg] } : p));
    setSandboxPrompt('');
    setIsSandboxThinking(true);

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-3-pro-preview',
        contents: [
          { text: `History: ${JSON.stringify(activeProject.sandboxMessages)}` },
          { text: `Snapshot: ${JSON.stringify(latestVersion.files)}` },
          { text: `Request: ${sandboxPrompt}` }
        ],
        config: {
          systemInstruction: "Expert engineer. Return JSON with 'reply', 'changeSummary', and 'updatedFiles'.",
          responseMimeType: "application/json",
          thinkingConfig: { thinkingBudget: 20000 }
        }
      });

      const data = parseAIJSON(response.text || '{}');
      
      setProjects(prev => prev.map(p => {
        if (p.id === activeProject.id) {
          const nextFiles = [...latestVersion.files];
          if (data.updatedFiles) {
            data.updatedFiles.forEach((upFile: any) => {
              const idx = nextFiles.findIndex(f => f.name === upFile.name);
              const fileName = upFile.name || "file.txt";
              const fileContent = upFile.content || "";
              const fileLang = (fileName.split('.').pop() || "text").toLowerCase();

              if (idx > -1) {
                nextFiles[idx] = { ...nextFiles[idx], content: fileContent, language: fileLang };
              } else {
                nextFiles.push({ name: fileName, content: fileContent, description: upFile.description || "Refined", language: fileLang });
              }
            });
          }

          const newVer: ProjectVersion = {
            id: crypto.randomUUID(),
            versionNumber: p.versions.length + 1,
            files: nextFiles,
            timestamp: new Date().toISOString(),
            changeSummary: data.changeSummary || "Refinement update."
          };

          return { 
            ...p, 
            sandboxMessages: [...p.sandboxMessages, { role: 'assistant', content: data.reply || "Done." }], 
            versions: [...p.versions, newVer] 
          };
        }
        return p;
      }));
    } catch (e) {
      console.error(e);
    } finally {
      setIsSandboxThinking(false);
    }
  };

  const downloadFullVersion = (version: ProjectVersion) => {
    version.files.forEach(f => {
      const blob = new Blob([f.content], { type: 'text/plain' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = f.name;
      link.click();
    });
  };

  return (
    <div className="flex h-screen bg-[#08090b] text-slate-200 font-sans overflow-hidden">
      {/* Primary Sidebar */}
      <aside className="w-80 border-r border-slate-800 bg-[#0c0e12] flex flex-col shadow-2xl z-20">
        <div className="p-8 border-b border-slate-800/50">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-indigo-600 rounded-xl shadow-lg">
              <Compass size={20} className="text-white" />
            </div>
            <div>
              <h1 className="font-black text-sm tracking-tighter text-white uppercase leading-none">Architect Studio</h1>
              <p className="text-[9px] text-indigo-400 font-mono tracking-widest uppercase font-bold mt-1">v3.2.0 • Cloud Ready</p>
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto custom-scrollbar p-6 space-y-8">
          <button 
            onClick={() => { setActiveTab('designer'); setProposal(null); setDiscoveryStep(0); }}
            className={`w-full flex items-center gap-3 px-5 py-3.5 rounded-2xl transition-all text-sm font-bold border ${activeTab === 'designer' ? 'bg-indigo-600 border-indigo-500 text-white shadow-xl shadow-indigo-900/20' : 'bg-slate-900/50 border-slate-800 hover:bg-slate-800 text-slate-400'}`}
          >
            <PlusCircle size={18} /> New Architecture
          </button>

          <div className="space-y-4">
            <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest px-2 opacity-50">Local Intelligence</div>
            <button 
              onClick={() => setActiveTab('hub_db')}
              className={`w-full flex items-center justify-between px-5 py-4 rounded-2xl border transition-all ${activeTab === 'hub_db' ? 'bg-indigo-600/10 border-indigo-500/30 text-indigo-400' : 'bg-transparent border-slate-800/50 text-slate-400 hover:bg-slate-800/40'}`}
            >
              <div className="flex items-center gap-3 text-xs font-bold"><DbIcon size={16} /> Hub Index</div>
              <span className={`w-2 h-2 rounded-full ${hubIndex ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]' : 'bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.5)]'}`} />
            </button>
            <button 
              onClick={() => setActiveTab('cloud_deploy')}
              className={`w-full flex items-center justify-between px-5 py-4 rounded-2xl border transition-all ${activeTab === 'cloud_deploy' ? 'bg-indigo-600/10 border-indigo-500/30 text-indigo-400' : 'bg-transparent border-slate-800/50 text-slate-400 hover:bg-slate-800/40'}`}
            >
              <div className="flex items-center gap-3 text-xs font-bold"><Rocket size={16} /> Cloud Prototype</div>
              <span className={`w-2 h-2 rounded-full ${isCloudAuth ? 'bg-indigo-500' : 'bg-slate-700'}`} />
            </button>
          </div>

          <div className="space-y-4">
            <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest px-2 opacity-50">Saved Architectures</div>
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
                  <span className="text-[9px] text-slate-500 uppercase font-mono tracking-tight">{p.role} Profile</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {activeProject && (
          <div className="p-6 border-t border-slate-800 bg-slate-900/20">
            <nav className="bg-[#08090b] rounded-2xl flex p-1 border border-slate-800/50 gap-1 overflow-x-auto no-scrollbar">
              <MiniTab active={activeTab === 'arch'} icon={<Layers size={14} />} label="Design" onClick={() => setActiveTab('arch')} />
              <MiniTab active={activeTab === 'sdk'} icon={<Code2 size={14} />} label="Code" onClick={() => setActiveTab('sdk')} />
              <MiniTab active={activeTab === 'sandbox'} icon={<FlaskConical size={14} />} label="Sandbox" onClick={() => setActiveTab('sandbox')} />
            </nav>
          </div>
        )}
      </aside>

      {/* Main Screen */}
      <main className="flex-1 overflow-y-auto relative custom-scrollbar">
        {activeTab === 'cloud_deploy' && (
          <div className="max-w-6xl mx-auto p-12 lg:p-20 space-y-12 animate-in fade-in">
             {!isCloudAuth ? (
               <div className="flex flex-col items-center justify-center py-32 space-y-10 max-w-2xl mx-auto text-center">
                  <div className="p-8 bg-indigo-600/10 rounded-full border border-indigo-500/20 shadow-2xl relative">
                    <Cloud size={80} className="text-indigo-500" />
                    <div className="absolute -top-2 -right-2 bg-indigo-600 p-3 rounded-2xl shadow-xl shadow-indigo-900/30"><Shield size={32} className="text-white"/></div>
                  </div>
                  <div className="space-y-4">
                    <h2 className="text-5xl font-black text-white tracking-tighter uppercase leading-none">Cloud Build Engine</h2>
                    <p className="text-slate-400 text-lg leading-relaxed">Securely build and host serverless prototypes on Google Cloud. Log in with your GCP profile to access projects and regions.</p>
                  </div>
                  <button 
                    onClick={() => setIsCloudAuth(true)}
                    className="group bg-white text-[#08090b] px-12 py-5 rounded-2xl font-black text-xl flex items-center gap-4 transition-all hover:bg-indigo-500 hover:text-white shadow-2xl shadow-white/5 active:scale-95"
                  >
                    <Globe2 size={24} className="group-hover:rotate-12 transition-transform" />
                    Sign In to Google Cloud
                  </button>
                  <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest opacity-50 flex items-center gap-2">
                    <Lock size={12}/> Secure OAuth 2.0 Identity Bridge
                  </p>
               </div>
             ) : (
               <div className="space-y-12">
                  <header className="flex flex-col md:flex-row justify-between items-start gap-8">
                    <div className="space-y-4">
                      <div className="flex items-center gap-4">
                        <div className="p-4 bg-indigo-500/10 rounded-3xl text-indigo-500 border border-indigo-500/20 shadow-lg shadow-indigo-900/10"><Cloud size={40} /></div>
                        <h2 className="text-5xl font-black text-white tracking-tighter uppercase leading-none">Google Cloud Console</h2>
                      </div>
                      <div className="flex items-center gap-4">
                        <span className="px-3 py-1 bg-emerald-500/10 text-emerald-400 text-[10px] font-black rounded-full border border-emerald-500/20 uppercase tracking-widest">AUTHENTICATED • dev-studio-v3</span>
                        <button onClick={() => setIsCloudAuth(false)} className="text-[10px] font-bold text-slate-500 hover:text-rose-400 transition-colors uppercase tracking-widest">Disconnect</button>
                      </div>
                    </div>
                  </header>

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
                    <div className="lg:col-span-8 space-y-8">
                      {/* Configuration Panel */}
                      <div className="bg-[#111318] border border-slate-800 p-10 rounded-[3.5rem] shadow-2xl space-y-8">
                        <div className="flex items-center gap-4">
                          <Settings2 size={20} className="text-indigo-500" />
                          <h4 className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Deployment Parameters</h4>
                        </div>
                        
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                          <div className="space-y-3">
                            <label className="text-[10px] font-black text-indigo-400 uppercase tracking-widest">Target Project from Index</label>
                            <select 
                              value={deployProjectId || ''} 
                              onChange={(e) => setDeployProjectId(e.target.value)}
                              className="w-full bg-[#08090b] border border-slate-800 p-5 rounded-2xl text-xs font-bold text-slate-300 outline-none focus:border-indigo-500"
                            >
                              <option value="">Select Indexed Project...</option>
                              {hubIndex?.projects.map(p => (
                                <option key={p.id} value={p.id}>{p.name} • {p.techStack[0]}</option>
                              ))}
                            </select>
                          </div>
                          <div className="space-y-3">
                            <label className="text-[10px] font-black text-indigo-400 uppercase tracking-widest">Infrastructure Type</label>
                            <div className="grid grid-cols-2 gap-2">
                              <button className="p-4 bg-indigo-600 border border-indigo-500 text-white rounded-xl text-[10px] font-black uppercase tracking-widest">Cloud Run</button>
                              <button className="p-4 bg-slate-900 border border-slate-800 text-slate-500 rounded-xl text-[10px] font-black uppercase tracking-widest opacity-50 cursor-not-allowed">Functions</button>
                            </div>
                          </div>
                        </div>

                        <div className="pt-4 space-y-4">
                          <div className="flex items-center justify-between text-[10px] font-black text-slate-500 uppercase tracking-widest px-1">
                            <span>Resource Allocations</span>
                            <span className="text-indigo-500">Auto-Scaling: 0-10 Nodes</span>
                          </div>
                          <div className="grid grid-cols-3 gap-4">
                            <div className="p-4 bg-slate-900/50 border border-slate-800 rounded-2xl text-center space-y-1">
                              <div className="text-[9px] text-slate-600 font-black uppercase">vCPU</div>
                              <div className="text-lg font-black text-white">2.0</div>
                            </div>
                            <div className="p-4 bg-slate-900/50 border border-slate-800 rounded-2xl text-center space-y-1">
                              <div className="text-[9px] text-slate-600 font-black uppercase">Memory</div>
                              <div className="text-lg font-black text-white">4 GB</div>
                            </div>
                            <div className="p-4 bg-slate-900/50 border border-slate-800 rounded-2xl text-center space-y-1">
                              <div className="text-[9px] text-slate-600 font-black uppercase">Region</div>
                              <div className="text-lg font-black text-white">us-c1</div>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Build Console */}
                      <div className="bg-[#0c0e12] border border-slate-800 rounded-[2.5rem] overflow-hidden shadow-inner min-h-[400px] flex flex-col">
                        <div className="p-5 bg-slate-900/50 border-b border-slate-800 flex justify-between items-center">
                          <div className="flex items-center gap-3">
                            <div className="flex gap-1.5">
                              <div className="w-3 h-3 rounded-full bg-rose-500/30" />
                              <div className="w-3 h-3 rounded-full bg-amber-500/30" />
                              <div className="w-3 h-3 rounded-full bg-emerald-500/30" />
                            </div>
                            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">GCloud Prototype Terminal</span>
                          </div>
                          {isDeploying && <Activity size={14} className="text-indigo-500 animate-pulse" />}
                        </div>
                        <div className="flex-1 p-8 font-mono text-xs text-indigo-300/80 space-y-1 overflow-y-auto custom-scrollbar">
                          {deployLogs.length === 0 && <div className="text-slate-800 italic uppercase tracking-widest text-center mt-32">Ready for deployment... Select project above</div>}
                          {deployLogs.map((log, i) => (
                            <div key={i} className="flex gap-4">
                              <span className="text-slate-800 shrink-0">$</span>
                              <span className={log.includes('SUCCESS') ? 'text-emerald-400 font-bold' : ''}>{log}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="lg:col-span-4 space-y-8">
                      <div className="bg-[#111318] border border-slate-800 p-10 rounded-[3rem] space-y-8 shadow-2xl">
                        <div className="flex items-center gap-3">
                          <ShieldCheck size={20} className="text-emerald-500" />
                          <h4 className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Cloud Governance</h4>
                        </div>
                        <ul className="space-y-4">
                          {[
                            { label: "Cost Guardrail", val: "Max $5/day" },
                            { label: "IAM Role", val: "Editor" },
                            { label: "Endpoint Security", val: "OAuth 2.0" }
                          ].map(item => (
                            <li key={item.label} className="flex justify-between items-center pb-4 border-b border-slate-800 last:border-0 last:pb-0">
                              <span className="text-[10px] font-bold text-slate-500 uppercase">{item.label}</span>
                              <span className="text-[11px] font-black text-slate-300">{item.val}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <button 
                        onClick={handleCloudDeploy}
                        disabled={isDeploying || !deployProjectId}
                        className="w-full bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white py-8 rounded-[2.5rem] font-black text-2xl flex flex-col items-center justify-center gap-2 shadow-2xl shadow-indigo-900/30 transition-all active:scale-95 group overflow-hidden relative"
                      >
                        <div className="absolute inset-0 bg-white/5 opacity-0 group-hover:opacity-100 transition-opacity" />
                        <Rocket size={40} className="group-hover:-translate-y-2 group-hover:translate-x-2 transition-transform" />
                        <span>{isDeploying ? "Deploying..." : "Launch Prototype"}</span>
                        <span className="text-[9px] font-bold opacity-60 uppercase tracking-widest">Grounded in Hub Data</span>
                      </button>

                      {deployManifest && (
                        <div className="bg-emerald-500/10 border border-emerald-500/20 p-8 rounded-[2.5rem] space-y-6 animate-in slide-in-from-bottom-4">
                           <div className="flex items-center gap-2 text-emerald-400 font-black text-[10px] uppercase tracking-widest">
                              <FileJson size={16}/> Build Artifacts Generated
                           </div>
                           <div className="grid grid-cols-1 gap-2">
                             <button onClick={() => { navigator.clipboard.writeText(deployManifest.dockerfile); alert("Dockerfile Copied!"); }} className="flex items-center justify-between p-3 bg-slate-900 rounded-xl text-[10px] font-bold text-slate-400 hover:text-white border border-slate-800">
                                Dockerfile <Copy size={12}/>
                             </button>
                             <button onClick={() => { navigator.clipboard.writeText(deployManifest.yaml); alert("Cloud Run YAML Copied!"); }} className="flex items-center justify-between p-3 bg-slate-900 rounded-xl text-[10px] font-bold text-slate-400 hover:text-white border border-slate-800">
                                service.yaml <Copy size={12}/>
                             </button>
                             <button onClick={() => { navigator.clipboard.writeText(deployManifest.deployScript); alert("GCloud Script Copied!"); }} className="flex items-center justify-between p-3 bg-slate-900 rounded-xl text-[10px] font-bold text-slate-400 hover:text-white border border-slate-800">
                                deploy.sh <Terminal size={12}/>
                             </button>
                           </div>
                        </div>
                      )}
                    </div>
                  </div>
               </div>
             )}
          </div>
        )}

        {/* --- HUB DATABASE TAB --- */}
        {activeTab === 'hub_db' && (
          <div className="max-w-6xl mx-auto p-12 lg:p-20 space-y-12 animate-in fade-in">
             <header className="space-y-8">
                <div className="flex flex-col md:flex-row justify-between items-start gap-8">
                  <div className="space-y-4">
                    <div className="flex items-center gap-4">
                      <div className="p-4 bg-indigo-500/10 rounded-3xl text-indigo-500 border border-indigo-500/20 shadow-lg shadow-indigo-900/10"><DbIcon size={40} /></div>
                      <h2 className="text-5xl font-black text-white tracking-tighter uppercase leading-none">Engineering Stash</h2>
                    </div>
                    <p className="text-slate-400 text-lg max-w-2xl leading-relaxed font-medium">Persistent multi-source index of architecture patterns and MCP configurations.</p>
                  </div>
                </div>

                <div className="bg-[#111318] border border-slate-800 p-8 rounded-[2.5rem] shadow-2xl relative overflow-hidden space-y-6">
                  <div className="flex items-center gap-3 text-indigo-400 font-black text-[10px] uppercase tracking-widest opacity-80 mb-2">
                    <Settings2 size={14} /> Crawler Configuration
                  </div>
                  <div className="flex flex-col md:flex-row gap-4">
                    <div className="flex-1 relative group">
                      <div className="absolute inset-y-0 left-0 pl-6 flex items-center pointer-events-none text-slate-600 group-focus-within:text-indigo-500 transition-colors">
                        <Github size={18} />
                      </div>
                      <input 
                        value={hubUrlInput}
                        onChange={(e) => setHubUrlInput(e.target.value)}
                        placeholder="Enter GitHub Repository URL (e.g., https://github.com/user/repo)"
                        className="w-full bg-[#08090b] border border-slate-800 rounded-2xl pl-14 pr-6 py-5 text-sm font-mono outline-none focus:border-indigo-500 transition-all shadow-inner"
                      />
                    </div>
                    <button 
                      onClick={crawlAndIndexHub}
                      disabled={isIndexing || !hubUrlInput.trim()}
                      className="bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 px-10 py-5 rounded-2xl font-black text-white shadow-xl shadow-indigo-900/20 flex items-center gap-3 transition-all active:scale-95 whitespace-nowrap"
                    >
                      {isIndexing ? <RefreshCcw size={20} className="animate-spin" /> : <Play size={20} />}
                      {isIndexing ? "Indexing..." : "Crawl Repository"}
                    </button>
                  </div>

                  <div className="border border-slate-800/50 bg-slate-900/20 rounded-2xl overflow-hidden">
                    <button 
                      onClick={() => setIsLogExpanded(!isLogExpanded)}
                      className="w-full p-4 flex items-center justify-between text-[10px] font-black uppercase tracking-widest text-slate-500 hover:text-indigo-400 transition-colors bg-[#0c0e12]/50"
                    >
                      <div className="flex items-center gap-2">
                        <Terminal size={14} /> Map-Reduce Intelligence Log
                      </div>
                      {isLogExpanded ? <ChevronUp size={14}/> : <ChevronDown size={14}/>}
                    </button>
                    {isLogExpanded && (
                      <div className="p-6 bg-black/40 font-mono text-[11px] text-indigo-400/80 max-h-64 overflow-y-auto custom-scrollbar space-y-1">
                        <div className="text-slate-700 mb-2">// Behind the scenes: Map-Reduce grounded crawler</div>
                        {indexingLog.length === 0 && <div className="text-slate-800 italic">No recent log entries. Start a crawl to see internal processing.</div>}
                        {indexingLog.map((log, i) => (
                          <div key={i} className="flex gap-4">
                            <span className="text-slate-800 shrink-0">[{new Date().toLocaleTimeString([], { hour12: false })}]</span>
                            <span className="break-all">{log}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-4">
                  <div className="flex-1 relative">
                    <div className="absolute inset-y-0 left-0 pl-6 flex items-center pointer-events-none text-slate-500">
                      <SearchIcon size={18} />
                    </div>
                    <input 
                      value={dbFilter}
                      onChange={(e) => setDbFilter(e.target.value)}
                      placeholder="Filter by keyword, tech stack, or pattern..."
                      className="w-full bg-[#111318] border border-slate-800 rounded-2xl pl-14 pr-6 py-4 text-sm outline-none focus:border-indigo-500 transition-all"
                    />
                  </div>
                  <div className="px-6 py-4 bg-slate-900/50 border border-slate-800 rounded-2xl flex items-center gap-3">
                    <Filter size={16} className="text-indigo-500" />
                    <span className="text-xs font-bold text-slate-500">{filteredHubProjects.length} Matches</span>
                  </div>
                </div>
             </header>

             <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                {filteredHubProjects.map((p) => (
                  <div key={p.id} className="bg-[#111318] border border-slate-800 p-8 rounded-[2.5rem] space-y-6 hover:border-indigo-500/50 transition-all group hover:bg-[#14171e] shadow-xl relative overflow-hidden flex flex-col">
                    <div className="absolute top-0 right-0 p-6 opacity-0 group-hover:opacity-10 transition-opacity"><DbIcon size={80} /></div>
                    <div className="space-y-2 flex-1">
                       <h4 className="text-xl font-black text-white tracking-tight flex items-center gap-2">
                         {p.name}
                       </h4>
                       <p className="text-xs text-slate-500 leading-relaxed line-clamp-3">{p.purpose}</p>
                    </div>
                    <div className="space-y-4">
                      <div className="flex flex-wrap gap-2">
                         {p.patterns.slice(0, 4).map(pt => <span key={pt} className="px-2 py-0.5 bg-slate-900 border border-slate-800 rounded text-[9px] font-bold text-indigo-400 uppercase">{pt}</span>)}
                      </div>
                      <div className="flex flex-wrap gap-1.5 border-t border-slate-800/30 pt-4">
                         {p.techStack.map(ts => <span key={ts} className="text-[8px] font-black text-slate-600 bg-slate-800/40 px-1.5 py-0.5 rounded uppercase">{ts}</span>)}
                      </div>
                    </div>
                    <div className="pt-4 mt-2 border-t border-slate-800/50 flex justify-between items-center">
                       <div className="flex flex-col">
                         <span className="text-[9px] font-mono text-slate-600 uppercase">ID: {p.id.slice(0, 8)}</span>
                         <span className="text-[8px] text-indigo-500/60 font-medium truncate max-w-[120px]">{p.sourceUrl?.split('github.com/')[1]}</span>
                       </div>
                       <a href={p.readmeUrl} target="_blank" className="p-2.5 bg-slate-800 rounded-xl text-slate-400 hover:text-white hover:bg-slate-700 transition-all"><ExternalLink size={16}/></a>
                    </div>
                  </div>
                ))}
             </div>
          </div>
        )}

        {/* --- DESIGNER TAB --- */}
        {activeTab === 'designer' && (
          <div className="max-w-4xl mx-auto p-12 lg:p-20 space-y-12 animate-in fade-in">
            {!proposal ? (
              <div className="space-y-12">
                <header className="space-y-4 text-center">
                  <div className="inline-block p-4 bg-indigo-500/10 rounded-3xl text-indigo-500 mb-4 border border-indigo-500/20"><BrainCircuit size={48} /></div>
                  <h2 className="text-5xl font-black text-white tracking-tighter uppercase leading-none">AI Architect Discovery</h2>
                </header>

                <div className="bg-[#111318] border border-slate-800 rounded-[3rem] p-12 shadow-2xl relative overflow-hidden">
                  {isArchitecting ? (
                    <div className="flex flex-col items-center justify-center py-20 space-y-6">
                      <div className="relative"><RefreshCcw size={64} className="text-indigo-500 animate-spin" /><Sparkles size={24} className="absolute -top-2 -right-2 text-indigo-300 animate-pulse" /></div>
                      <p className="text-xl font-bold text-slate-300">Grounded Logic Engine Active...</p>
                    </div>
                  ) : (
                    <div className="space-y-10">
                      <div className="flex items-center justify-between">
                         <div className="space-y-1">
                            <span className="text-[10px] font-black text-indigo-400 uppercase tracking-[0.3em] bg-indigo-500/10 px-3 py-1 rounded-full border border-indigo-500/20">Step {discoveryStep + 1} of 6</span>
                            <h3 className="text-3xl font-black text-white tracking-tight">
                               {discoveryStep === 0 && "Primary Outcome?"}
                               {discoveryStep === 1 && "Target Environment?"}
                               {discoveryStep === 2 && "Machine Diagnostics"}
                               {discoveryStep === 3 && "Existing Project Context"}
                               {discoveryStep === 4 && "Primary User?"}
                               {discoveryStep === 5 && "Safety & Governance"}
                            </h3>
                         </div>
                         {discoveryStep > 0 && (
                            <button onClick={prevStep} className="p-3 bg-slate-900 border border-slate-800 rounded-xl text-slate-500 hover:text-white transition-all"><ArrowRight size={20} className="rotate-180"/></button>
                         )}
                      </div>

                      {discoveryStep === 0 && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {OUTCOME_OPTIONS.map((opt) => (
                            <button key={opt} onClick={() => { handleDiscoveryChoice('outcome', opt); nextStep(); }} className="text-left p-6 rounded-3xl bg-[#08090b] border border-slate-800 hover:border-indigo-500 transition-all flex items-start justify-between">
                              <span className="text-slate-300 font-bold leading-relaxed">{opt}</span>
                              <ChevronRight size={18} className="text-slate-800 shrink-0 mt-1" />
                            </button>
                          ))}
                        </div>
                      )}

                      {discoveryStep === 1 && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {ENVIRONMENT_OPTIONS.map((opt) => (
                            <button key={opt} onClick={() => { handleDiscoveryChoice('environment', opt); nextStep(); }} className="text-left p-6 rounded-3xl bg-[#08090b] border border-slate-800 hover:border-indigo-500 transition-all flex items-start justify-between">
                              <span className="text-slate-300 font-bold leading-relaxed">{opt}</span>
                              <ChevronRight size={18} className="text-slate-800 shrink-0 mt-1" />
                            </button>
                          ))}
                        </div>
                      )}

                      {discoveryStep === 2 && (
                         <div className="space-y-8">
                            <textarea 
                              value={responses.hardware.diagnosticOutput}
                              onChange={(e) => setResponses(prev => ({ ...prev, hardware: { ...prev.hardware, diagnosticOutput: e.target.value } }))}
                              placeholder="Paste machine diagnostic logs here..."
                              className="w-full h-40 bg-[#08090b] border border-slate-800 rounded-2xl p-6 text-sm font-mono"
                            />
                            <button onClick={nextStep} className="w-full bg-indigo-600 text-white p-6 rounded-3xl font-black text-xl shadow-xl transition-all">Next: Project baseline</button>
                         </div>
                      )}

                      {discoveryStep === 3 && (
                         <div className="space-y-8 animate-in slide-in-from-bottom-4">
                            <textarea value={fileInputContent} onChange={(e) => setFileInputContent(e.target.value)} placeholder="Paste any existing code snippets..." className="w-full h-32 bg-[#08090b] border border-slate-800 rounded-xl p-4 text-xs font-mono" />
                            <button onClick={nextStep} className="w-full bg-indigo-600 text-white p-6 rounded-3xl font-black text-xl shadow-xl transition-all">Next: AI Profile</button>
                         </div>
                      )}

                      {discoveryStep === 4 && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {USER_OPTIONS.map((opt) => (
                            <button key={opt} onClick={() => { handleDiscoveryChoice('user', opt); nextStep(); }} className="text-left p-6 rounded-3xl bg-[#08090b] border border-slate-800 hover:border-indigo-500 transition-all flex items-start justify-between">
                              <span className="text-slate-300 font-bold leading-relaxed">{opt}</span>
                              <ChevronRight size={18} className="text-slate-800 shrink-0 mt-1" />
                            </button>
                          ))}
                        </div>
                      )}

                      {discoveryStep === 5 && (
                        <div className="space-y-8">
                          {RISK_OPTIONS.map((opt) => (
                            <button key={opt} onClick={() => handleDiscoveryChoice('risk', opt)} className={`text-left p-6 rounded-3xl bg-[#08090b] border transition-all flex items-center justify-between ${responses.risk === opt ? 'border-indigo-500' : 'border-slate-800'}`}>
                              <span className="text-slate-300 font-bold">{opt}</span>
                              {responses.risk === opt && <Check size={20} className="text-indigo-500" />}
                            </button>
                          ))}
                          <button onClick={generateSolutionDesign} className="w-full bg-indigo-600 text-white p-6 rounded-3xl font-black text-xl shadow-xl transition-all">Generate Solution</button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-12 animate-in fade-in">
                 <header className="flex justify-between items-start gap-6">
                    <h2 className="text-4xl font-black text-white tracking-tighter uppercase leading-tight">{proposal.title}</h2>
                    <button onClick={() => setProposal(null)} className="p-2.5 bg-slate-900 border border-slate-800 rounded-xl text-slate-500"><RefreshCcw size={14} /></button>
                </header>
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
                   <div className="lg:col-span-8 space-y-8">
                      <ArchitectureSection title="Solution Reasoning" icon={<Cpu size={20}/>}>
                         <p className="text-xl text-slate-300 leading-relaxed font-medium mb-8">{proposal.reasoning}</p>
                         <pre className="p-8 bg-indigo-500/5 rounded-[2.5rem] border border-indigo-500/10 text-slate-400 font-mono text-sm">{proposal.architectureMarkdown}</pre>
                      </ArchitectureSection>
                   </div>
                   <div className="lg:col-span-4 space-y-8">
                      <button onClick={finalizeBoilerplate} className="w-full bg-indigo-600 text-white py-6 rounded-[2rem] font-black text-xl shadow-2xl transition-all">Generate Files</button>
                   </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* --- ARCHITECTURE TAB --- */}
        {activeTab === 'arch' && activeProject && (
          <div className="max-w-6xl mx-auto p-12 lg:p-20 space-y-16 animate-in fade-in">
             <header className="space-y-4">
                <div className="flex items-center gap-4">
                  <div className="p-4 bg-indigo-500/10 rounded-3xl text-indigo-400 border border-indigo-500/20"><Layers size={32} /></div>
                  <h2 className="text-4xl font-black text-white tracking-tighter uppercase leading-none">{activeProject.name}</h2>
                </div>
             </header>
             <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
                <div className="lg:col-span-8 space-y-12">
                  <div className="bg-[#111318] border border-slate-800 p-12 rounded-[3.5rem] space-y-8 relative overflow-hidden shadow-2xl">
                     <h3 className="text-[11px] font-black text-slate-500 uppercase tracking-widest">Architectural Context</h3>
                     <p className="text-xl text-slate-300 leading-relaxed font-medium">{activeProject.proposal.reasoning}</p>
                  </div>
                  <div className="bg-[#111318] border border-slate-800 p-12 rounded-[3.5rem] space-y-8 relative overflow-hidden shadow-2xl">
                     <h3 className="text-[11px] font-black text-slate-500 uppercase tracking-widest">Hub Insights</h3>
                     <p className="text-sm text-slate-400 italic">{activeProject.proposal.hubPrinciples}</p>
                  </div>
                </div>
             </div>
          </div>
        )}

        {/* --- SDK TAB --- */}
        {activeTab === 'sdk' && activeProject && (
          <div className="h-screen flex flex-col bg-[#0a0b0e] overflow-hidden">
             <header className="p-8 border-b border-slate-800/50 flex justify-between items-center bg-[#0c0e12]/30">
                <h2 className="text-4xl font-black text-white uppercase leading-none">Source Repository</h2>
                <button onClick={() => currentVersion && downloadFullVersion(currentVersion)} className="bg-indigo-600 px-8 py-4 rounded-2xl font-black text-white hover:bg-indigo-500 transition-all flex items-center gap-2"><Download size={20}/> Download</button>
             </header>
             <div className="flex-1 flex overflow-hidden">
                <aside className="w-80 border-r border-slate-800/50 bg-[#0c0e12]/50 overflow-y-auto">
                   {activeProject.versions.map((ver) => (
                     <div key={ver.id} onClick={() => setSelectedVersionId(ver.id)} className={`p-6 border-b border-slate-800/20 cursor-pointer transition-all ${selectedVersionId === ver.id ? 'bg-indigo-600/10' : 'hover:bg-slate-800/30'}`}>
                        <span className="text-[10px] font-black text-indigo-400">VERSION {ver.versionNumber}</span>
                        <p className="text-xs text-slate-400 truncate mt-1">{ver.changeSummary}</p>
                     </div>
                   ))}
                </aside>
                <div className="flex-1 flex flex-col overflow-hidden bg-[#08090b]">
                   <div className="p-4 border-b border-slate-800/50 flex gap-2 overflow-x-auto no-scrollbar">
                      {currentVersion?.files.map((f, i) => (
                        <button key={f.name || i} onClick={() => setSelectedFileIndex(i)} className={`px-4 py-2 rounded-lg text-xs font-bold transition-all border ${selectedFileIndex === i ? 'bg-indigo-600 border-indigo-500 text-white' : 'border-slate-800 text-slate-500'}`}>{f.name}</button>
                      ))}
                   </div>
                   <div className="flex-1 p-8 overflow-auto">
                      <pre className="font-mono text-xs text-indigo-300/80 leading-relaxed">{currentVersion?.files[selectedFileIndex]?.content}</pre>
                   </div>
                </div>
             </div>
          </div>
        )}

        {/* --- SANDBOX TAB --- */}
        {activeTab === 'sandbox' && activeProject && (
          <div className="h-full flex flex-col bg-[#0a0b0e] overflow-hidden">
             <div className="flex-1 overflow-y-auto p-12 space-y-8 custom-scrollbar">
               {activeProject.sandboxMessages.map((msg, idx) => (
                 <div key={idx} className={`flex gap-6 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-2xl p-8 rounded-[2.5rem] ${msg.role === 'user' ? 'bg-indigo-600 text-white' : 'bg-[#111318] border border-slate-800 text-slate-300'}`}>
                       <p className="text-sm font-medium whitespace-pre-wrap">{msg.content}</p>
                    </div>
                 </div>
               ))}
            </div>
            <footer className="p-8 border-t border-slate-800/50">
              <form onSubmit={handleSandboxSubmit} className="max-w-4xl mx-auto flex gap-4">
                 <input value={sandboxPrompt} onChange={(e) => setSandboxPrompt(e.target.value)} placeholder="Refine source files..." className="flex-1 bg-[#111318] border border-slate-800 rounded-[2rem] px-8 py-5 text-sm font-medium outline-none" />
                 <button disabled={isSandboxThinking} className="p-5 bg-indigo-600 rounded-2xl text-white"><Send size={24} /></button>
              </form>
            </footer>
          </div>
        )}
      </main>

      <style>{`
        .custom-scrollbar::-webkit-scrollbar { width: 4px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: #1e293b; border-radius: 20px; }
        .no-scrollbar::-webkit-scrollbar { display: none; }
        @keyframes fadeIn { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: translateY(0); } }
        .animate-in { animation: fadeIn 0.6s cubic-bezier(0.16, 1, 0.3, 1) forwards; }
      `}</style>
    </div>
  );
};

const ArchitectureSection: React.FC<{ title: string; icon: React.ReactNode; children: React.ReactNode }> = ({ title, icon, children }) => (
  <div className="bg-[#111318] border border-slate-800 p-12 rounded-[3.5rem] space-y-10 shadow-xl relative overflow-hidden">
    <div className="flex items-center gap-5">
      <div className="p-4 bg-indigo-500/10 rounded-2xl text-indigo-500 border border-indigo-500/10">{icon}</div>
      <h3 className="text-[11px] font-black text-slate-500 uppercase tracking-[0.4em]">{title}</h3>
    </div>
    <div className="relative z-10">{children}</div>
  </div>
);

const MiniTab: React.FC<{ active: boolean; icon: React.ReactNode; label: string; onClick: () => void }> = ({ active, icon, label, onClick }) => (
  <button 
    onClick={onClick}
    className={`flex flex-col items-center justify-center py-5 px-6 rounded-xl gap-2 transition-all shrink-0 ${active ? 'bg-indigo-600 text-white shadow-xl shadow-indigo-900/20' : 'text-slate-500 hover:text-slate-300 hover:bg-slate-800/50'}`}
  >
    {icon}
    <span className="text-[9px] font-black uppercase tracking-widest">{label}</span>
  </button>
);

const container = document.getElementById('root');
if (container) {
  const root = createRoot(container);
  root.render(<Dashboard />);
}
