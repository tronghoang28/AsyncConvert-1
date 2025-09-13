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

  const handleConvert = () => {
    if (!originalCode) return
    
    setConversionStatus('converting')
    setErrorMessage('')
    const startTime = Date.now()
    
    console.log('Starting conversion process...')
    
    // Simulate conversion process
    setTimeout(() => {
      try {
        // Simple conversion simulation
        let converted = originalCode
          .replace(/import requests/g, 'import aiohttp\nimport asyncio')
          .replace(/def (\w+)\(/g, 'async def $1(session, ')
          .replace(/requests\.get\((.*?)\)/g, 'session.get($1)')
          .replace(/requests\.post\((.*?)\)/g, 'session.post($1)')
          .replace(/requests\.put\((.*?)\)/g, 'session.put($1)')
          .replace(/requests\.delete\((.*?)\)/g, 'session.delete($1)')
          .replace(/\.json\(\)/g, 'await response.json()')
          .replace(/response = (session\.\w+\(.*?\))/g, 'async with $1 as response:')
        
        // Add session context if not present
        if (!converted.includes('async with aiohttp.ClientSession()')) {
          converted += '\n\n# Sử dụng async functions\nasync def main():\n    async with aiohttp.ClientSession() as session:\n        # Call your async functions here\n        pass\n\nif __name__ == "__main__":\n    asyncio.run(main())'
        }
        
        setConvertedCode(converted)
        setConversionStatus('success')
        
        const conversionTime = (Date.now() - startTime) / 1000
        const originalFunctionCount = stats.totalFunctions
        const convertedFunctionCount = originalFunctionCount // Assume all converted for demo
        const successRate = originalFunctionCount > 0 ? (convertedFunctionCount / originalFunctionCount) * 100 : 100
        
        setStats({
          ...stats,
          convertedFunctions: convertedFunctionCount,
          successRate: successRate,
          conversionTime: conversionTime,
          issuesFound: Math.max(0, originalFunctionCount - convertedFunctionCount)
        })
        
        console.log('Conversion completed successfully', {
          conversionTime,
          successRate,
          convertedFunctions: convertedFunctionCount
        })
        
      } catch (error) {
        setConversionStatus('error')
        setErrorMessage('Lỗi trong quá trình chuyển đổi: ' + (error as Error).message)
        console.error('Conversion failed:', error)
      }
    }, Math.random() * 2000 + 1000) // Random delay 1-3s for realism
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