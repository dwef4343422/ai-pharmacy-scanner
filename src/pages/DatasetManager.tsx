import React, { useState } from 'react';
import { Upload, Loader2, CheckCircle, AlertCircle } from 'lucide-react';

export function DatasetManager() {
  const [images, setImages] = useState<File[]>([]);
  const [projectName, setProjectName] = useState('');
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState<string | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      setImages(Array.from(e.target.files));
      setStatus(null);
    }
  };

  const uploadToRoboflow = async () => {
    if (images.length === 0 || !projectName) return;
    setUploading(true);
    setProgress(0);
    setStatus('Uploading...');
    
    let completed = 0;
    for (const image of images) {
        const reader = new FileReader();
        const base64 = await new Promise<string>((resolve) => {
            reader.onload = () => resolve(reader.result as string);
            reader.readAsDataURL(image);
        });

        try {
            const res = await fetch('/api/roboflow/upload', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ imageBase64: base64, projectName })
            });
            if (!res.ok) throw new Error('Upload failed');
            completed++;
            setProgress((completed / images.length) * 100);
        } catch (e) {
            setStatus('Error uploading');
            setUploading(false);
            return;
        }
    }
    
    setUploading(false);
    setStatus('Upload complete!');
  };

  return (
    <div className="p-6 max-w-2xl mx-auto">
        <h1 className="text-2xl font-bold mb-4">Dataset Manager</h1>
        <div className="mb-4">
            <label className="block mb-1">Roboflow Project Name</label>
            <input type="text" placeholder="Project Name" value={projectName} onChange={e => setProjectName(e.target.value)} className="border p-2 w-full rounded" />
        </div>
        <div className="mb-4">
            <label className="block mb-1">Select Images</label>
            <input type="file" multiple onChange={handleFileChange} className="border p-2 w-full rounded" />
        </div>
        <button onClick={uploadToRoboflow} disabled={uploading || images.length === 0 || !projectName} className="bg-blue-600 text-white p-2 rounded flex items-center gap-2">
            {uploading ? <Loader2 className="animate-spin" /> : <Upload size={18} />}
            {uploading ? 'Uploading...' : 'Upload to Roboflow'}
        </button>
        {uploading && (
            <div className="w-full bg-gray-200 mt-4 rounded h-4 overflow-hidden">
                <div style={{width: `${progress}%`}} className="bg-blue-600 h-full transition-all duration-300"></div>
            </div>
        )}
        {status && (
            <div className={`mt-4 flex items-center gap-2 ${status === 'Upload complete!' ? 'text-green-600' : 'text-red-600'}`}>
                {status === 'Upload complete!' ? <CheckCircle size={18} /> : <AlertCircle size={18} />}
                {status}
            </div>
        )}
    </div>
  );
}
