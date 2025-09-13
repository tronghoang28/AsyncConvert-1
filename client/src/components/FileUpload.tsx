import { useCallback, useState } from 'react'
import { useDropzone } from 'react-dropzone'
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Upload, X, FileCode, AlertCircle } from 'lucide-react'

interface FileUploadProps {
  onFileUpload?: (content: string, filename: string) => void
  className?: string
}

export default function FileUpload({ onFileUpload, className = "" }: FileUploadProps) {
  const [uploadedFile, setUploadedFile] = useState<{ name: string; content: string } | null>(null)
  const [error, setError] = useState<string | null>(null)

  const onDrop = useCallback((acceptedFiles: File[]) => {
    const file = acceptedFiles[0]
    if (file) {
      // Check if it's a Python file
      if (!file.name.endsWith('.py') && !file.name.endsWith('.txt')) {
        setError('Chỉ hỗ trợ file .py hoặc .txt')
        return
      }

      const reader = new FileReader()
      reader.onload = (e) => {
        const content = e.target?.result as string
        setUploadedFile({ name: file.name, content })
        setError(null)
        onFileUpload?.(content, file.name)
        console.log('File uploaded:', file.name, 'Size:', content.length, 'bytes')
      }
      reader.readAsText(file)
    }
  }, [onFileUpload])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'text/plain': ['.py', '.txt'],
      'application/x-python': ['.py']
    },
    multiple: false
  })

  const removeFile = () => {
    setUploadedFile(null)
    setError(null)
    console.log('File removed')
  }

  if (uploadedFile) {
    return (
      <Card className={`p-6 ${className}`}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <FileCode className="h-5 w-5 text-primary" />
            <div>
              <div className="font-medium text-foreground" data-testid="text-filename">
                {uploadedFile.name}
              </div>
              <div className="text-sm text-muted-foreground">
                {uploadedFile.content.length} ký tự
              </div>
            </div>
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={removeFile}
            data-testid="button-remove-file"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      </Card>
    )
  }

  return (
    <Card className={`p-8 ${className}`}>
      <div
        {...getRootProps()}
        className={`border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors ${
          isDragActive
            ? 'border-primary bg-primary/5'
            : 'border-border hover:border-primary/50 hover:bg-accent/50'
        }`}
        data-testid="dropzone-upload"
      >
        <input {...getInputProps()} />
        <Upload className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
        <div className="space-y-2">
          <div className="text-lg font-medium text-foreground">
            {isDragActive ? 'Thả file Python vào đây...' : 'Upload file Python'}
          </div>
          <div className="text-sm text-muted-foreground">
            Kéo thả file .py hoặc click để chọn file
          </div>
          <div className="text-xs text-muted-foreground">
            Hỗ trợ file .py và .txt
          </div>
        </div>
        
        {error && (
          <div className="mt-4 flex items-center gap-2 text-destructive text-sm">
            <AlertCircle className="h-4 w-4" />
            {error}
          </div>
        )}
      </div>
    </Card>
  )
}