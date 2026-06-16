import React, { useState, useRef } from 'react';
import { UploadCloud, FileText, CheckCircle, Briefcase, FileSignature, Copy, Download, Loader2, Sparkles, FileDown, Mail } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Button } from './components/ui/button';
import { Tabs, TabsList, TabsTrigger } from './components/ui/tabs';
import { cn } from './lib/utils';
import { saveAs } from 'file-saver';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import * as marked from 'marked';

export default function App() {
  const [resumeText, setResumeText] = useState('');
  const [jobDescription, setJobDescription] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  
  const [resumeOutput, setResumeOutput] = useState('');
  const [coverLetterOutput, setCoverLetterOutput] = useState('');
  const [coldEmailOutput, setColdEmailOutput] = useState('');
  const [atsReportOutput, setAtsReportOutput] = useState('');

  const [activeTab, setActiveTab] = useState('resume');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    const formData = new FormData();
    formData.append('resume', file);

    try {
      const res = await fetch('/api/extract-resume', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (res.ok) {
        setResumeText(data.text);
      } else {
        alert(data.error || 'Failed to extract text from file.');
      }
    } catch (err) {
      console.error(err);
      alert('Error uploading file.');
    } finally {
      setIsUploading(false);
      // reset file input
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleGenerate = async () => {
    if (!resumeText.trim() || !jobDescription.trim()) {
      alert('Please provide both resume text and a job description.');
      return;
    }

    setIsGenerating(true);
    setResumeOutput('');
    setCoverLetterOutput('');
    setColdEmailOutput('');
    setAtsReportOutput('');

    try {
      const res = await fetch('/api/tailor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ resumeText, jobDescription }),
      });
      
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to generate content');
      }

      const fullOutput = data.output;
      
      // Parse output blocks based on the master prompt structure
      const extractSection = (markerStart: string) => {
        const marker = `[${markerStart}]`;
        const startIdx = fullOutput.indexOf(marker);
        if (startIdx === -1) return '';
        
        let content = fullOutput.substring(startIdx + marker.length);
        
        // Remove leading '====' and newlines
        content = content.replace(/^\s*=+\s*/, '').trim();
        
        // Find the next section marker. We use a regex that matches common next markers
        const nextMarkerRegex = /\n\s*(?:={3,}\s*)?\[(?:TAILORED RESUME|COVER LETTER|COLD EMAIL|ATS KEYWORD MATCH REPORT)\]/i;
        const nextMatch = content.match(nextMarkerRegex);
        
        if (nextMatch && nextMatch.index !== undefined) {
          content = content.substring(0, nextMatch.index);
        }
        
        // Clean up any trailing '===='
        content = content.replace(/\s*=+\s*$/, '').trim();
        return content;
      };

      const extractedResume = extractSection('TAILORED RESUME');
      const extractedCL = extractSection('COVER LETTER');
      const extractedEmail = extractSection('COLD EMAIL');
      const extractedATS = extractSection('ATS KEYWORD MATCH REPORT');

      // Fallback styling / extraction cleanup
      setResumeOutput(extractedResume.replace(/^=+\n/g, '').trim() || 'Could not parse resume part correctly:\n' + fullOutput);
      setCoverLetterOutput(extractedCL.replace(/^=+\n/g, '').trim());
      setColdEmailOutput(extractedEmail.replace(/^=+\n/g, '').trim());
      setAtsReportOutput(extractedATS.replace(/^=+\n/g, '').trim());
      
      setActiveTab('resume');
    } catch (err: any) {
      console.error(err);
      alert(err.message || 'An error occurred during generation.');
    } finally {
      setIsGenerating(false);
    }
  };

  const currentOutput = 
    activeTab === 'resume' ? resumeOutput : 
    activeTab === 'cover-letter' ? coverLetterOutput : 
    activeTab === 'cold-email' ? coldEmailOutput :
    atsReportOutput;

  const handleCopy = () => {
    navigator.clipboard.writeText(currentOutput);
    // basic feedback could be added here
  };

  const handleDownloadTxt = () => {
    const blob = new Blob([currentOutput], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = activeTab === 'resume' 
      ? `Zalak-Patel-UXUI-Designer-10Y+ Experience.txt` 
      : activeTab === 'cover-letter' ? `Zalak-Patel-UXUI-Designer-10Y+ Experience-CoverLetter.txt`
      : activeTab === 'cold-email' ? `Zalak-Patel-ColdEmail.txt`
      : `Zalak-Patel-ATS-Report.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const getHtmlFromMarkdown = () => {
    const rawHtml = marked.parse(currentOutput, { async: false }) as string;
    // Inject some basic styling to make print output match requested aesthetics
    return `
      <div style="font-family: 'Times New Roman', Times, serif; font-size: 11pt; line-height: 1.4; color: #000; background-color: #fff; padding: 20px;">
        <style>
          .pdf-content h1 {
            font-size: 16pt;
            font-weight: bold;
            margin-bottom: 8px;
            text-align: left;
            color: #000;
          }
          .pdf-content h2, .pdf-content h3 {
            font-size: 12pt;
            font-weight: bold;
            margin-top: 16px;
            margin-bottom: 4px;
            color: #000;
          }
          .pdf-content a {
            color: #0000FF;
            text-decoration: underline;
          }
          .pdf-content hr {
            display: block;
            border: 0;
            border-top: 1px solid #000;
            margin: 8px 0;
            padding: 0;
          }
          .pdf-content ul {
            margin-top: 4px;
            margin-bottom: 8px;
            padding-left: 20px;
            list-style-type: disc;
          }
          .pdf-content li {
            display: list-item;
            margin-bottom: 4px;
          }
          .pdf-content p {
            margin-top: 4px;
            margin-bottom: 4px;
          }
        </style>
        <div class="pdf-content">
          ${rawHtml}
        </div>
      </div>
    `;
  };

  const handleDownloadDocx = async () => {
    try {
      const htmlString = getHtmlFromMarkdown();
      
      const response = await fetch('/api/download-docx', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ html: htmlString }),
      });

      if (!response.ok) {
        throw new Error('Failed to generate DOCX');
      }

      const blob = await response.blob();
      const fileName = activeTab === 'resume' 
        ? 'Zalak-Patel-UXUI-Designer-10Y+ Experience.docx' 
        : activeTab === 'cover-letter' ? 'Zalak-Patel-UXUI-Designer-10Y+ Experience-CoverLetter.docx'
        : 'Zalak-Patel-ColdEmail.docx';
      saveAs(blob, fileName);
    } catch (e) {
      console.error(e);
      alert('Error generating DOCX');
    }
  };

  const handleDownloadPdf = async () => {
    try {
      const htmlString = getHtmlFromMarkdown();

      const fileName = activeTab === 'resume' 
        ? 'Zalak-Patel-UXUI-Designer-10Y+ Experience.pdf' 
        : activeTab === 'cover-letter' ? 'Zalak-Patel-UXUI-Designer-10Y+ Experience-CoverLetter.pdf'
        : 'Zalak-Patel-ColdEmail.pdf';

      const opt = {
        margin:       0.5,
        filename:     fileName,
        image:        { type: 'jpeg' as const, quality: 0.98 },
        html2canvas:  { scale: 2, backgroundColor: '#ffffff' },
        jsPDF:        { unit: 'in', format: 'letter', orientation: 'portrait' as const }
      };

      const html2pdf = (await import('html2pdf.js')).default;
      html2pdf().set(opt).from(htmlString).save();
    } catch (e) {
      console.error(e);
      alert('Error generating PDF');
    }
  };

  return (
    <div className="min-h-screen text-slate-100 flex flex-col p-4 sm:p-8 selection:bg-white/20">
      <header className="max-w-5xl w-full mx-auto mb-10 flex flex-col items-center text-center">
        <motion.div 
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="inline-flex items-center justify-center p-3 bg-white/5 rounded-2xl backdrop-blur-xl border border-white/10 mb-6 shadow-2xl"
        >
          <Sparkles className="w-6 h-6 text-indigo-400" />
        </motion.div>
        <motion.h1 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.1 }}
          className="text-4xl sm:text-5xl font-semibold tracking-tight mb-4 bg-gradient-to-br from-white to-white/60 text-transparent bg-clip-text"
        >
          Zecco's Resume Tailor
        </motion.h1>
        <motion.p 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.2 }}
          className="text-white/60 max-w-lg text-lg"
        >
          Craft your ATS-optimized resume, cover letter, and keyword match report instantly with precision.
        </motion.p>
      </header>

      <main className="max-w-7xl w-full mx-auto grid grid-cols-1 lg:grid-cols-2 gap-8 items-start mb-24">
        {/* INPUT COLUMN */}
        <motion.div 
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.3 }}
          className="flex flex-col gap-6"
        >
          <div className="flex flex-col bg-white/5 backdrop-blur-xl border border-white/10 rounded-3xl p-6 shadow-2xl">
            <h2 className="text-xl font-medium mb-4 flex items-center gap-2">
              <FileText className="w-5 h-5 text-blue-400" /> Original Resume
            </h2>
            <div className="flex flex-col gap-3">
              <input 
                type="file" 
                ref={fileInputRef} 
                onChange={handleFileUpload} 
                accept=".txt,.pdf,.docx" 
                className="hidden" 
              />
              <Button 
                variant="outline" 
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploading}
                className="w-full justify-start text-white/70 h-12"
              >
                {isUploading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <UploadCloud className="w-4 h-4 mr-2" />}
                {isUploading ? 'Extracting...' : 'Upload PDF / DOCX'}
              </Button>
              <div className="relative flex items-center py-2">
                <div className="flex-grow border-t border-white/10"></div>
                <span className="flex-shrink-0 mx-4 text-white/40 text-xs uppercase tracking-wider">or paste text</span>
                <div className="flex-grow border-t border-white/10"></div>
              </div>
              <textarea 
                value={resumeText}
                onChange={(e) => setResumeText(e.target.value)}
                placeholder="Paste your base resume text here..."
                className="w-full h-48 bg-black/20 border border-white/10 rounded-xl p-4 text-sm text-white/90 placeholder:text-white/30 focus:outline-none focus:ring-1 focus:ring-white/30 resize-none transition-all"
              />
            </div>
          </div>

          <div className="flex flex-col bg-white/5 backdrop-blur-xl border border-white/10 rounded-3xl p-6 shadow-2xl">
            <h2 className="text-xl font-medium mb-4 flex items-center gap-2">
              <Briefcase className="w-5 h-5 text-emerald-400" /> Target Job Description
            </h2>
            <textarea 
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
              placeholder="Paste the target job description here..."
              className="w-full h-48 bg-black/20 border border-white/10 rounded-xl p-4 text-sm text-white/90 placeholder:text-white/30 focus:outline-none focus:ring-1 focus:ring-white/30 resize-none transition-all"
            />
          </div>

          <Button 
            onClick={handleGenerate} 
            disabled={isGenerating || !resumeText.trim() || !jobDescription.trim()}
            className={cn(
              "w-full h-14 rounded-2xl text-base shadow-[0_0_40px_-10px_rgba(129,140,248,0.3)] transition-all",
              isGenerating ? "bg-indigo-500/50" : "bg-indigo-500 hover:bg-indigo-400"
            )}
          >
            {isGenerating ? (
              <>
                <Loader2 className="w-5 h-5 mr-3 animate-spin"/> Tailoring Documents...
              </>
            ) : (
              <>
                <Sparkles className="w-5 h-5 mr-3"/> Tailor My Application
              </>
            )}
          </Button>
        </motion.div>

        {/* OUTPUT COLUMN */}
        <motion.div 
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.4 }}
          className="flex flex-col bg-white/5 backdrop-blur-xl border border-white/10 rounded-3xl overflow-hidden shadow-2xl h-full min-h-[600px]"
        >
          {resumeOutput ? (
            <Tabs value={activeTab} onValueChange={setActiveTab} className="flex flex-col h-full">
              <div className="p-4 border-b border-white/10 bg-black/20 flex flex-wrap gap-4 items-center justify-between">
                <TabsList>
                  <TabsTrigger value="resume" className="gap-2">
                    <FileText className="w-4 h-4" /> Resume
                  </TabsTrigger>
                  <TabsTrigger value="cover-letter" className="gap-2">
                    <FileSignature className="w-4 h-4" /> Cover Letter
                  </TabsTrigger>
                  <TabsTrigger value="ats" className="gap-2">
                    <CheckCircle className="w-4 h-4" /> ATS Report
                  </TabsTrigger>
                  <TabsTrigger value="cold-email" className="gap-2">
                    <Mail className="w-4 h-4" /> Cold Email
                  </TabsTrigger>
                </TabsList>

                <div className="flex gap-2">
                  <Button variant="ghost" className="h-8 px-2 text-xs" onClick={handleCopy} title="Copy to clipboard">
                    <Copy className="w-4 h-4" />
                  </Button>
                  <Button variant="ghost" className="h-8 px-2 text-xs" onClick={handleDownloadTxt} title="Download as .txt">
                    <span className="font-semibold mr-1">TXT</span> <Download className="w-3 h-3" />
                  </Button>
                  {activeTab !== 'ats' && (
                    <>
                      <Button variant="ghost" className="h-8 px-2 text-xs" onClick={handleDownloadDocx} title="Download as .docx">
                        <span className="font-semibold mr-1">DOCX</span> <FileDown className="w-3 h-3" />
                      </Button>
                      <Button variant="ghost" className="h-8 px-2 text-xs" onClick={handleDownloadPdf} title="Download as .pdf">
                        <span className="font-semibold mr-1">PDF</span> <FileDown className="w-3 h-3" />
                      </Button>
                    </>
                  )}
                </div>
              </div>
              
              <div className="flex-1 p-0 overflow-hidden relative">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeTab}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.2 }}
                    className="absolute inset-0 p-6 overflow-y-auto"
                  >
                    <div className="markdown-body font-sans leading-relaxed text-sm">
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>
                        {currentOutput}
                      </ReactMarkdown>
                    </div>
                  </motion.div>
                </AnimatePresence>
              </div>
            </Tabs>
          ) : (
            <div className="flex flex-col items-center justify-center h-full p-12 text-center text-white/30">
              <div className="w-24 h-24 mb-6 rounded-full border border-white/5 flex items-center justify-center bg-black/20">
                {isGenerating ? (
                  <Loader2 className="w-10 h-10 animate-spin text-white/40" />
                ) : (
                  <FileText className="w-10 h-10 text-white/20" />
                )}
              </div>
              <p className="text-lg">
                {isGenerating ? 'AI is analyzing your profile...' : 'Your tailored application will appear here.'}
              </p>
            </div>
          )}
        </motion.div>
      </main>

      <footer className="text-center mt-12 mb-8 text-white/50 text-sm">
        Powered by <a href="https://www.linkedin.com/in/zalak-zecco-patel-3a618890/" target="_blank" rel="noopener noreferrer" className="text-indigo-400 hover:text-indigo-300 transition-colors underline underline-offset-4">Zecco</a>
      </footer>
    </div>
  );
}
