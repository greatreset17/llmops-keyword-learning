'use client';

import React, { useState, useMemo, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import { 
  ChevronDown, 
  ChevronRight, 
  BookOpen, 
  Loader2, 
  Search, 
  Menu, 
  X,
  BookMarked,
  Terminal,
  HelpCircle,
  AlertCircle
} from 'lucide-react';
import { chaptersData, Chapter, Section } from '../data/chapters';

export default function LLMOpsKeywordApp() {
  // Navigation & UI States
  const [openNodes, setOpenNodes] = useState<Record<string, boolean>>({});
  const [activeId, setActiveId] = useState<string | null>(null);
  const [selectedKeyword, setSelectedKeyword] = useState<{ id: string; title: string } | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(true);

  // API Interaction States
  const [explanation, setExplanation] = useState<string>('');
  const [activeModel, setActiveModel] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  // Popup States for "Related Keywords" quick lookups
  const [popupKeyword, setPopupKeyword] = useState<string | null>(null);
  const [popupContent, setPopupContent] = useState<string>('');
  const [popupLoading, setPopupLoading] = useState(false);
  const [popupError, setPopupError] = useState<string | null>(null);
  const [popupModel, setPopupModel] = useState<string>('');

  // Toggle accordion nodes
  const toggleNode = (nodeId: string) => {
    setOpenNodes((prev) => ({
      ...prev,
      [nodeId]: !prev[nodeId],
    }));
  };

  // Helper: check if a section is a leaf node (has no children)
  const isLeafNode = (section: Section): boolean => {
    return !section.sections || section.sections.length === 0;
  };

  // Deep search logic: auto-expand matching nodes and return if they match search
  const matchesSearch = (title: string): boolean => {
    if (!searchTerm) return false;
    return title.toLowerCase().includes(searchTerm.toLowerCase());
  };

  // Find if any child matches the search (to auto-expand parent nodes)
  const hasMatchingChild = (section: Section): boolean => {
    if (matchesSearch(section.title)) return true;
    if (section.sections) {
      return section.sections.some(subSec => hasMatchingChild(subSec));
    }
    return false;
  };

  const hasMatchingChildInChapter = (chapter: Chapter): boolean => {
    if (matchesSearch(chapter.title)) return true;
    return chapter.sections.some(sec => hasMatchingChild(sec));
  };

  // Auto-expand nodes that match search query
  useEffect(() => {
    if (searchTerm.trim() === '') return;

    const newOpenNodes: Record<string, boolean> = {};
    
    chaptersData.forEach((chapter) => {
      if (hasMatchingChildInChapter(chapter)) {
        newOpenNodes[`chapter-${chapter.id}`] = true;
      }
      
      const checkSections = (sections: Section[], parentKey: string) => {
        sections.forEach(sec => {
          if (hasMatchingChild(sec)) {
            newOpenNodes[sec.id] = true;
            if (sec.sections) {
              checkSections(sec.sections, sec.id);
            }
          }
        });
      };
      
      checkSections(chapter.sections, `chapter-${chapter.id}`);
    });

    setOpenNodes(prev => ({ ...prev, ...newOpenNodes }));
  }, [searchTerm]);

  // Handle keyword click -> fetch technical explanation from Gemini API
  const handleSelectKeyword = async (id: string, title: string) => {
    setActiveId(id);
    setSelectedKeyword({ id, title });
    setIsLoading(true);
    setApiError(null);
    setExplanation('');
    setActiveModel(null);

    // On mobile, close sidebar on selection
    if (window.innerWidth < 1024) {
      setSidebarOpen(false);
    }

    try {
      const response = await fetch('/api/explain', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ id, name: title }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || '技術解説の取得に失敗しました。');
      }

      setExplanation(data.explanation);
      setActiveModel(data.modelUsed);
    } catch (err: any) {
      console.error(err);
      setApiError(err.message || '接続エラーが発生しました。ネットワークまたはAPIキーを確認してください。');
    } finally {
      setIsLoading(false);
    }
  };

  // Trigger quick popup explanation for related inline keywords
  const handleKeywordPopup = async (keyword: string) => {
    // Basic cleanup of keyword text
    const cleanKeyword = keyword.trim().replace(/^['"`]+|['"`]+$/g, '');
    setPopupKeyword(cleanKeyword);
    setPopupLoading(true);
    setPopupError(null);
    setPopupContent('');
    setPopupModel('');

    try {
      const response = await fetch('/api/explain', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ name: cleanKeyword, isQuick: true }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || '簡易解説の取得に失敗しました。');
      }

      setPopupContent(data.explanation);
      setPopupModel(data.modelUsed);
    } catch (err: any) {
      console.error(err);
      setPopupError(err.message || '定義の取得中にエラーが発生しました。');
    } finally {
      setPopupLoading(false);
    }
  };

  // Override components in ReactMarkdown to render custom interactive buttons for keywords
  const markdownComponents = {
    a: ({ node, children, href, ...props }: any) => {
      const keywordText = String(children);
      return (
        <button
          onClick={() => handleKeywordPopup(keywordText)}
          className="text-blue-600 dark:text-blue-400 hover:underline font-bold bg-transparent border-none p-0 inline cursor-pointer text-left align-baseline decoration-blue-500/50"
          title={`${keywordText} の簡易定義を表示`}
        >
          {children}
        </button>
      );
    }
  };

  // Recursive Section Renderer for nested tables of contents
  const renderSection = (section: Section, depth: number = 0) => {
    const hasChildren = !isLeafNode(section);
    const isOpen = !!openNodes[section.id];
    const isSelected = activeId === section.id;
    const highlight = searchTerm && section.title.toLowerCase().includes(searchTerm.toLowerCase());

    if (hasChildren) {
      return (
        <div key={section.id} className="w-full">
          <button
            onClick={() => toggleNode(section.id)}
            className={`w-full text-left flex items-center justify-between py-1.5 px-3 rounded-md transition-all duration-150 hover:bg-slate-200/50 dark:hover:bg-slate-800/40 text-xs font-semibold text-slate-700 dark:text-slate-300`}
            style={{ paddingLeft: `${depth * 12 + 12}px` }}
          >
            <span className={highlight ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-100 px-0.5 rounded' : ''}>
              {section.id} {section.title}
            </span>
            {isOpen ? <ChevronDown className="w-3.5 h-3.5 opacity-60" /> : <ChevronRight className="w-3.5 h-3.5 opacity-60" />}
          </button>
          
          {isOpen && (
            <div className="mt-0.5 space-y-0.5">
              {section.sections?.map(subSec => renderSection(subSec, depth + 1))}
            </div>
          )}
        </div>
      );
    }

    // Leaf (Keyword) node
    return (
      <button
        key={section.id}
        id={`keyword-${section.id}`}
        onClick={() => handleSelectKeyword(section.id, section.title)}
        className={`w-full text-left flex items-center gap-2 py-1.5 px-3 rounded-md transition-all duration-150 text-xs text-left
          ${isSelected 
            ? 'bg-blue-600 text-white font-medium shadow-sm shadow-blue-500/10' 
            : 'hover:bg-slate-200/50 dark:hover:bg-slate-800/40 text-slate-600 dark:text-slate-400'
          }`}
        style={{ paddingLeft: `${depth * 12 + 12}px` }}
      >
        <BookMarked className={`w-3.5 h-3.5 flex-shrink-0 ${isSelected ? 'text-white' : 'text-slate-400 dark:text-slate-500'}`} />
        <span className={`truncate ${highlight ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-100 px-0.5 rounded' : ''}`}>
          {section.id} {section.title}
        </span>
      </button>
    );
  };

  return (
    <div className="flex flex-col h-screen overflow-hidden bg-slate-50 dark:bg-[#0B0F19]">
      
      {/* 1. Header (Premium, Minimal, Technical) */}
      <header className="flex-shrink-0 h-16 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111625] px-4 md:px-6 flex items-center justify-between z-20 shadow-sm shadow-slate-100 dark:shadow-none">
        <div className="flex items-center gap-3">
          <button 
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 lg:hidden"
            aria-label="Toggle Sidebar"
          >
            <Menu className="w-5 h-5" />
          </button>
          
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded bg-blue-600 text-white dark:bg-blue-500">
              <Terminal className="w-4 h-4" />
            </div>
            <div>
              <h1 className="text-sm font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-1.5">
                LLMOps Keyword Learning App
                <span className="text-[10px] font-mono font-medium px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                  {activeModel || 'gemini-3.5-flash'}
                </span>
              </h1>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 font-medium hidden sm:block">
                本番環境における大規模言語モデル運用ガイド (全10章 完全網羅)
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-4 text-xs text-slate-500 dark:text-slate-400 font-mono">
          <span className="hidden md:inline">SYSTEM STATE: ACTIVE</span>
          <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse"></span>
        </div>
      </header>

      {/* 2. Main Workspace Layout */}
      <div className="flex-1 flex overflow-hidden relative">
        
        {/* Left Pane: Sidebar Navigation (Scrollable accordion) */}
        <aside 
          className={`absolute lg:relative top-0 bottom-0 left-0 w-80 md:w-90 flex-shrink-0 border-r border-slate-200 dark:border-slate-800 bg-slate-100/80 dark:bg-[#111625] flex flex-col h-full z-10 transition-transform duration-200 ease-in-out lg:transform-none
            ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
        >
          {/* Sidebar Search Bar */}
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex-shrink-0 bg-slate-100/50 dark:bg-[#111625]/50">
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400 dark:text-slate-500" />
              <input
                id="search-input"
                type="text"
                placeholder="キーワード検索..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md py-1.5 pl-9 pr-8 text-xs placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:focus:ring-blue-500 text-slate-900 dark:text-slate-100"
              />
              {searchTerm && (
                <button
                  onClick={() => setSearchTerm('')}
                  className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Interactive TOC Tree */}
          <nav className="flex-1 overflow-y-auto p-3 space-y-1 bg-slate-100/30 dark:bg-[#111625]/30">
            {chaptersData.map((chapter) => {
              const chapterKey = `chapter-${chapter.id}`;
              const isOpen = !!openNodes[chapterKey];
              const highlight = searchTerm && chapter.title.toLowerCase().includes(searchTerm.toLowerCase());

              return (
                <div key={chapter.id} className="mb-1.5">
                  {/* Chapter Header Button */}
                  <button
                    onClick={() => toggleNode(chapterKey)}
                    className={`w-full text-left flex items-center justify-between py-2 px-3 rounded-md transition-all duration-150 hover:bg-slate-200/70 dark:hover:bg-slate-800/60
                      ${isOpen 
                        ? 'bg-slate-200/40 dark:bg-slate-800/30 font-bold text-slate-900 dark:text-white' 
                        : 'text-slate-800 dark:text-slate-200 font-medium'
                      }`}
                  >
                    <div className="flex items-center gap-2 text-xs truncate">
                      <BookOpen className={`w-3.5 h-3.5 flex-shrink-0 ${isOpen ? 'text-blue-500' : 'text-slate-500'}`} />
                      <span className={highlight ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-100 px-0.5 rounded' : ''}>
                        {chapter.title}
                      </span>
                    </div>
                    {isOpen ? <ChevronDown className="w-3.5 h-3.5 opacity-70" /> : <ChevronRight className="w-3.5 h-3.5 opacity-70" />}
                  </button>

                  {/* Chapter's Sections (Recursive) */}
                  {isOpen && (
                    <div className="mt-1 space-y-0.5 border-l border-slate-200 dark:border-slate-800 ml-4 pl-1">
                      {chapter.sections.map(section => renderSection(section))}
                    </div>
                  )}
                </div>
              );
            })}
          </nav>
        </aside>

        {/* Backdrop for mobile sidebar */}
        {sidebarOpen && (
          <div 
            onClick={() => setSidebarOpen(false)}
            className="absolute inset-0 bg-slate-900/20 backdrop-blur-xs lg:hidden z-0"
          ></div>
        )}

        {/* Right Pane: Main Technical Explanation Area */}
        <main className="flex-1 overflow-y-auto bg-white dark:bg-[#0B0F19] p-6 md:p-12 relative flex flex-col">
          {isLoading ? (
            /* Loading State */
            <div className="flex-1 flex flex-col items-center justify-center text-slate-400 dark:text-slate-500">
              <Loader2 className="w-8 h-8 animate-spin text-blue-600 dark:text-blue-500 mb-3" />
              <p className="text-xs font-mono tracking-widest uppercase">Generating Technical Explanation...</p>
              <p className="text-[10px] mt-1 text-slate-500">書籍『LLMOps』に準拠した情報を抽出中</p>
            </div>
          ) : apiError ? (
            /* Error State */
            <div className="flex-1 flex flex-col items-center justify-center p-6 text-center max-w-lg mx-auto">
              <AlertCircle className="w-12 h-12 text-rose-500 dark:text-rose-400 mb-4" />
              <h2 className="text-base font-bold text-slate-900 dark:text-white mb-2">技術解説の取得エラー</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">{apiError}</p>
              <button
                onClick={() => selectedKeyword && handleSelectKeyword(selectedKeyword.id, selectedKeyword.title)}
                className="bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 px-4 py-2 rounded-md text-xs font-semibold transition"
              >
                再試行する
              </button>
            </div>
          ) : selectedKeyword && explanation ? (
            /* Display Markdown Content */
            <article className="max-w-4xl w-full mx-auto pb-16 animate-fade-in">
              {/* Keyword Metadata Header */}
              <div className="border-b border-slate-200 dark:border-slate-800 pb-6 mb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 text-[10px] font-mono font-bold tracking-widest text-blue-600 dark:text-blue-400 uppercase mb-1">
                    <span>SECTION {selectedKeyword.id}</span>
                  </div>
                  <h2 className="text-xl md:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                    {selectedKeyword.title}
                  </h2>
                </div>
                <div className="flex-shrink-0 text-slate-400 dark:text-slate-500 text-xs font-mono bg-slate-100 dark:bg-[#111625] px-3 py-1.5 rounded border border-slate-200/50 dark:border-slate-800 flex items-center gap-1.5">
                  <span>MODEL: {activeModel || 'gemini-3.5-flash'}</span>
                </div>
              </div>

              {/* Parsed Markdown Body */}
              <div className="markdown-body">
                <ReactMarkdown components={markdownComponents}>{explanation}</ReactMarkdown>
              </div>
            </article>
          ) : (
            /* Placeholder state (Unselected) */
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-slate-400 dark:text-slate-500">
              <HelpCircle className="w-12 h-12 text-slate-300 dark:text-slate-700 mb-4" />
              <h2 className="text-sm font-bold text-slate-800 dark:text-slate-200 mb-1">
                LLMOps技術解説ナビゲーター
              </h2>
              <p className="text-xs text-slate-500 max-w-sm">
                左側の目次ツリーから学習したいキーワードを選択してください。書籍に基づく実務レベルの簡潔な解説がこちらに表示されます。
              </p>
            </div>
          )}
        </main>

      </div>

      {/* 3. Quick Definition Popup Modal */}
      {popupKeyword && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <div 
            onClick={(e) => e.stopPropagation()} 
            className="bg-white dark:bg-[#111625] border border-slate-200 dark:border-slate-800 rounded-lg shadow-xl max-w-md w-full p-6 relative flex flex-col gap-4"
          >
            {/* Close button */}
            <button 
              onClick={() => setPopupKeyword(null)}
              className="absolute right-4 top-4 text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300 transition"
              aria-label="Close popup"
            >
              <X className="w-4 h-4" />
            </button>

            {/* Content header */}
            <div>
              <span className="text-[9px] font-mono font-bold tracking-widest text-blue-600 dark:text-blue-400 uppercase">
                QUICK DEFINITION
              </span>
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white mt-0.5">
                {popupKeyword}
              </h3>
            </div>

            {/* Content body */}
            <div className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed font-medium min-h-[60px] flex items-center">
              {popupLoading ? (
                <div className="w-full flex items-center justify-center py-4">
                  <Loader2 className="w-5 h-5 animate-spin text-blue-600 dark:text-blue-500 mr-2" />
                  <span className="font-mono text-[10px] tracking-wider text-slate-400">LOADING DEFINITION...</span>
                </div>
              ) : popupError ? (
                <div className="flex items-start gap-2 text-rose-500">
                  <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                  <span>{popupError}</span>
                </div>
              ) : (
                <p>{popupContent}</p>
              )}
            </div>

            {/* Content footer / actions */}
            {!popupLoading && !popupError && (
              <div className="border-t border-slate-100 dark:border-slate-800/80 pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <span className="text-[9px] font-mono text-slate-400 dark:text-slate-500">
                  MODEL: {popupModel || 'gemini-3.5-flash'}
                </span>
                
                <button
                  onClick={() => {
                    // Deep dive into this keyword by triggering regular explanation
                    handleSelectKeyword("Reference", popupKeyword);
                    setPopupKeyword(null);
                  }}
                  className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-1.5 rounded text-[10px] font-bold tracking-wide transition shadow-sm shadow-blue-500/10 flex items-center justify-center gap-1 cursor-pointer"
                >
                  <BookOpen className="w-3 h-3" />
                  このキーワードを詳しく学習する
                </button>
              </div>
            )}
          </div>
          {/* Backdrop click closes popup */}
          <div onClick={() => setPopupKeyword(null)} className="absolute inset-0 -z-10"></div>
        </div>
      )}

    </div>
  );
}
