
import React, { useState, useEffect, useCallback } from 'react';
import { Header } from './components/Header';
import { Hero } from './components/Hero';
import { FileUploader } from './components/FileUploader';
import { LoadingIndicator } from './components/LoadingIndicator';
import { MetadataCard } from './components/MetadataCard';
import { HowItWorks } from './components/HowItWorks';
import { WhyMetadataMatters } from './components/WhyMetadataMatters';
import { FAQ } from './components/FAQ';
import { Footer } from './components/Footer';
import { ApiKeyModal } from './components/ApiKeyModal';
import { generateMetadataWithGemini } from './services/geminiService';
import type { SelectedFile, ResultData } from './types';

const App: React.FC = () => {
    const [selectedFiles, setSelectedFiles] = useState<Map<string, SelectedFile>>(new Map());
    const [results, setResults] = useState<ResultData[]>([]);
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [progress, setProgress] = useState({ completed: 0, total: 0 });
    const [currentFileName, setCurrentFileName] = useState('');
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [modalReason, setModalReason] = useState<string | null>(null);
    const [apiKeys, setApiKeys] = useState<string[]>([]);
    const [theme, setTheme] = useState<'light' | 'dark'>(() => {
        if (localStorage.theme === 'dark' || (!('theme' in localStorage) && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
            return 'dark';
        }
        return 'light';
    });
    
    useEffect(() => {
        if (theme === 'dark') {
            document.documentElement.classList.add('dark');
            localStorage.setItem('theme', 'dark');
        } else {
            document.documentElement.classList.remove('dark');
            localStorage.setItem('theme', 'light');
        }
    }, [theme]);
    
    const toggleTheme = () => {
        setTheme(prevTheme => (prevTheme === 'light' ? 'dark' : 'light'));
    };
    
    useEffect(() => {
        try {
            const storedKeys = localStorage.getItem('userApiKeys');
            if (storedKeys) {
                const parsedKeys = JSON.parse(storedKeys);
                if (Array.isArray(parsedKeys)) {
                    setApiKeys(parsedKeys);
                }
            }
        } catch (error) {
            console.error("Failed to load API keys from local storage:", error);
            localStorage.removeItem('userApiKeys');
        }
    }, []);

    const saveKeys = (keys: string[]) => {
        setApiKeys(keys);
        localStorage.setItem('userApiKeys', JSON.stringify(keys));
    };

    const handleFileChange = (newFiles: Map<string, SelectedFile>) => {
        setSelectedFiles(new Map([...selectedFiles, ...newFiles]));
    };

    const removeFile = (fileName: string) => {
        setSelectedFiles(prev => {
            const newMap = new Map(prev);
            newMap.delete(fileName);
            return newMap;
        });
    };

    const handleGeneration = async () => {
        if (selectedFiles.size === 0) return;
        if (apiKeys.length === 0) {
            setModalReason("Please add at least one API key to start generating.");
            setIsModalOpen(true);
            return;
        }

        setIsLoading(true);
        setResults([]);
        setProgress({ completed: 0, total: selectedFiles.size });
        
        let completedCount = 0;
        const newResults: ResultData[] = [];

        for (const [name, { file, base64 }] of selectedFiles.entries()) {
            completedCount++;
            setCurrentFileName(name);
            setProgress({ completed: completedCount, total: selectedFiles.size });

            try {
                const metadata = await generateMetadataWithGemini(base64, file.type, apiKeys);
                newResults.push({
                    status: 'success',
                    data: {
                        ...metadata,
                        imageSrc: URL.createObjectURL(file),
                        fileName: name,
                        base64,
                        mimeType: file.type,
                    }
                });
            } catch (error: any) {
                newResults.push({
                    status: 'error',
                    data: {
                        fileName: name,
                        imageSrc: URL.createObjectURL(file),
                        errorMessage: error.message || 'An unknown error occurred.',
                    }
                });
            }
            setResults([...newResults]);
        }
        
        setIsLoading(false);
        setSelectedFiles(new Map());
        document.getElementById('generation-status')?.scrollIntoView({ behavior: 'smooth' });
    };
    
    const handleRegenerate = useCallback(async (index: number) => {
        const resultToRegen = results[index];
        // FIX: Correctly guard for success status to ensure type safety.
        if (resultToRegen.status !== 'success') return;
       
        const originalData = resultToRegen.data;

        // FIX: Correctly create the 'loading' state object by removing metadata properties,
        // which resolves the TypeScript type incompatibility error.
        setResults(prev => prev.map((r, i) => {
            if (i === index && r.status === 'success') {
                // eslint-disable-next-line @typescript-eslint/no-unused-vars
                const { title, description, mainTag, keywords, ...baseData } = r.data;
                return { status: 'loading', data: baseData };
            }
            return r;
        }));

        try {
            const metadata = await generateMetadataWithGemini(originalData.base64, originalData.mimeType, apiKeys);
            setResults(prev => prev.map((r, i) => i === index ? {
                status: 'success',
                data: { ...originalData, ...metadata }
            } : r));
        } catch (error: any) {
             setResults(prev => prev.map((r, i) => i === index ? {
                status: 'error',
                data: {
                    fileName: originalData.fileName,
                    imageSrc: originalData.imageSrc,
                    errorMessage: error.message || 'Failed to regenerate.',
                }
            } : r));
        }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [results, apiKeys]);


    return (
        <>
            <Header onOpenModal={() => setIsModalOpen(true)} theme={theme} toggleTheme={toggleTheme} />
            <main className="container mx-auto p-4 lg:p-8">
                <Hero />
                <FileUploader
                    selectedFiles={selectedFiles}
                    onFileChange={handleFileChange}
                    onRemoveFile={removeFile}
                    onGenerate={handleGeneration}
                />
                <div id="generation-status" className="mt-10">
                    {isLoading && (
                        <LoadingIndicator
                            completed={progress.completed}
                            total={progress.total}
                            fileName={currentFileName}
                        />
                    )}
                    <div className="space-y-6">
                        {results.map((result, index) => (
                           <MetadataCard 
                                key={result.data.fileName + index} 
                                result={result} 
                                onRegenerate={() => handleRegenerate(index)}
                           />
                        ))}
                    </div>
                </div>
                <HowItWorks />
                <WhyMetadataMatters />
                <FAQ />
            </main>
            <Footer />
            <ApiKeyModal
                isOpen={isModalOpen}
                onClose={() => { setIsModalOpen(false); setModalReason(null); }}
                apiKeys={apiKeys}
                onSaveKeys={saveKeys}
                reason={modalReason}
            />
        </>
    );
};

export default App;