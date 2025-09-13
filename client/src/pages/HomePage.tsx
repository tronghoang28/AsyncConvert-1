import { useState } from 'react'
import Header from '@/components/Header'
import FileUpload from '@/components/FileUpload'
import CodeEditor from '@/components/CodeEditor'
import ConversionStats from '@/components/ConversionStats'
import { ThemeProvider, useTheme } from '@/components/ThemeProvider'

function HomePageContent() {
  const { theme, setTheme } = useTheme()
  const [originalCode, setOriginalCode] = useState('')
  const [convertedCode, setConvertedCode] = useState('')
  const [filename, setFilename] = useState('')
  const [conversionStatus, setConversionStatus] = useState<'idle' | 'converting' | 'success' | 'error'>('idle')
  const [errorMessage, setErrorMessage] = useState('')
  const [stats, setStats] = useState({
    totalFunctions: 0,
    convertedFunctions: 0,
    successRate: 0,
    conversionTime: 0,
    issuesFound: 0
  })

  const handleFileUpload = (content: string, name: string) => {
    setOriginalCode(content)
    setFilename(name)
    setConvertedCode('')
    setConversionStatus('idle')
    setErrorMessage('')
    
    // Analyze uploaded code for stats
    const functionCount = (content.match(/def\s+\w+/g) || []).length
    const requestCalls = (content.match(/requests\.\w+/g) || []).length
    
    setStats({
      totalFunctions: functionCount,
      convertedFunctions: 0,
      successRate: 0,
      conversionTime: 0,
      issuesFound: 0
    })
    
    console.log('File uploaded and analyzed:', {
      functions: functionCount,
      requestCalls: requestCalls,
      filename: name
    })
  }

  const handleConvert = async () => {
    if (!originalCode) return
    
    setConversionStatus('converting')
    setErrorMessage('')
    
    console.log('Starting real conversion process...')
    
    try {
      const response = await fetch('/api/convert', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          originalCode,
          filename,
          options: {
            preserveComments: true,
            addErrorHandling: true,
            useSessionContext: true
          }
        })
      })
      
      const result = await response.json()
      
      if (result.success) {
        setConvertedCode(result.convertedCode)
        setConversionStatus('success')
        setStats(result.stats)
        
        if (result.warnings && result.warnings.length > 0) {
          console.warn('Conversion warnings:', result.warnings)
        }
        
        console.log('Conversion completed successfully:', {
          stats: result.stats,
          hasWarnings: result.warnings?.length || 0,
          hasErrors: result.errors?.length || 0
        })
      } else {
        setConversionStatus('error')
        const errorMsg = result.message || 'Unknown conversion error'
        setErrorMessage(errorMsg)
        
        if (result.errors && result.errors.length > 0) {
          console.error('Conversion errors:', result.errors)
        }
      }
      
    } catch (error) {
      setConversionStatus('error')
      const errorMsg = error instanceof Error ? error.message : 'Network error'
      setErrorMessage(`Lỗi kết nối: ${errorMsg}`)
      console.error('Conversion request failed:', error)
    }
  }

  const handleUpload = () => {
    // Trigger file input click - would be implemented in real app
    console.log('Upload button clicked - would open file dialog')
  }

  const handleDownload = () => {
    if (!convertedCode || !filename) return
    
    const blob = new Blob([convertedCode], { type: 'text/python' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename.replace(/\.py$/, '_async.py')
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
    
    console.log('File downloaded:', a.download)
  }

  return (
    <div className="min-h-screen bg-background">
      <Header
        isDark={theme === 'dark'}
        onThemeToggle={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
        onUpload={handleUpload}
        onDownload={handleDownload}
        canDownload={!!convertedCode}
      />
      
      <main className="container mx-auto px-4 py-8 space-y-8">
        {/* Upload Section */}
        <section>
          <FileUpload onFileUpload={handleFileUpload} />
        </section>
        
        {/* Stats Section */}
        {originalCode && (
          <section>
            <ConversionStats stats={stats} />
          </section>
        )}
        
        {/* Code Editor Section */}
        <section>
          <CodeEditor
            originalCode={originalCode}
            convertedCode={convertedCode}
            isConverting={conversionStatus === 'converting'}
            conversionStatus={conversionStatus}
            errorMessage={errorMessage}
            onConvert={handleConvert}
          />
        </section>
        
        {/* Instructions */}
        {!originalCode && (
          <section className="text-center py-12">
            <div className="max-w-2xl mx-auto space-y-4">
              <h2 className="text-2xl font-semibold text-foreground">
                Cách sử dụng
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-8">
                <div className="space-y-2">
                  <div className="w-8 h-8 bg-primary text-primary-foreground rounded-full flex items-center justify-center font-semibold mx-auto">
                    1
                  </div>
                  <h3 className="font-medium">Upload file Python</h3>
                  <p className="text-sm text-muted-foreground">
                    Kéo thả hoặc chọn file .py chứa code requests
                  </p>
                </div>
                <div className="space-y-2">
                  <div className="w-8 h-8 bg-primary text-primary-foreground rounded-full flex items-center justify-center font-semibold mx-auto">
                    2
                  </div>
                  <h3 className="font-medium">Chuyển đổi</h3>
                  <p className="text-sm text-muted-foreground">
                    Click "Chuyển đổi" để tự động tạo async code
                  </p>
                </div>
                <div className="space-y-2">
                  <div className="w-8 h-8 bg-primary text-primary-foreground rounded-full flex items-center justify-center font-semibold mx-auto">
                    3
                  </div>
                  <h3 className="font-medium">Download</h3>
                  <p className="text-sm text-muted-foreground">
                    Tải về file Python đã chuyển đổi
                  </p>
                </div>
              </div>
            </div>
          </section>
        )}
      </main>
    </div>
  )
}

export default function HomePage() {
  return (
    <ThemeProvider defaultTheme="dark">
      <HomePageContent />
    </ThemeProvider>
  )
}