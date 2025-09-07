
export interface SelectedFile {
    file: File;
    base64: string;
}

export interface Metadata {
    title: string;
    description: string;
    mainTag: string;
    keywords: string;
}

export interface SuccessResultData extends Metadata {
    imageSrc: string;
    fileName: string;
    base64: string;
    mimeType: string;
}

export interface ErrorResultData {
    imageSrc: string;
    fileName: string;
    errorMessage: string;
}

export type ResultData = 
    | { status: 'success'; data: SuccessResultData }
    | { status: 'error'; data: ErrorResultData }
    | { status: 'loading'; data: Omit<SuccessResultData, keyof Metadata> };
