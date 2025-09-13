import { useState } from 'react'
import { Card, CardHeader, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Copy, Check, RefreshCw, AlertTriangle } from 'lucide-react'

interface CodeEditorProps {
  originalCode?: string
  convertedCode?: string
  isConverting?: boolean
  conversionStatus?: 'idle' | 'converting' | 'success' | 'error'
  errorMessage?: string
  onConvert?: () => void
  className?: string
}

export default function CodeEditor({
  originalCode = '',
  convertedCode = '',
  isConverting = false,
  conversionStatus = 'idle',
  errorMessage = '',
  onConvert,
  className = ''
}: CodeEditorProps) {
  const [copiedSide, setCopiedSide] = useState<'original' | 'converted' | null>(null)

  const copyToClipboard = async (text: string, side: 'original' | 'converted') => {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedSide(side)
      setTimeout(() => setCopiedSide(null), 2000)
      console.log(`Code copied from ${side} side`)
    } catch (err) {
      console.error('Failed to copy code:', err)
    }
  }

  const getStatusBadge = () => {
    switch (conversionStatus) {
      case 'converting':
        return <Badge variant="secondary" className="animate-pulse">Đang chuyển đổi...</Badge>
      case 'success':
        return <Badge variant="outline" className="text-chart-2 border-chart-2">Chuyển đổi thành công</Badge>
      case 'error':
        return <Badge variant="destructive">Lỗi chuyển đổi</Badge>
      default:
        return null
    }
  }

  const highlightPythonSyntax = (code: string) => {
    // Basic syntax highlighting for Python
    return code
      .replace(/(import|from|as|async|await|def|class|if|else|elif|for|while|try|except|finally|with|return|yield)\b/g, 
        '<span class="text-blue-400 font-medium">$1</span>')
      .replace(/(requests|aiohttp|session|ClientSession)(\.[a-zA-Z_][a-zA-Z0-9_]*)?/g, 
        '<span class="text-purple-400 font-medium">$1</span><span class="text-green-400">$2</span>')
      .replace(/(['"])((?:\\.|(?!\1)[^\\])*)\1/g, 
        '<span class="text-green-400">$1$2$1</span>')
      .replace(/#.*/g, '<span class="text-gray-500 italic">$&</span>')
  }

  return (
    <div className={`grid grid-cols-1 lg:grid-cols-2 gap-4 ${className}`}>
      {/* Original Code */}
      <Card className="flex flex-col min-h-[400px]">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
          <div>
            <h3 className="font-medium text-foreground">Code gốc (Requests)</h3>
            <p className="text-sm text-muted-foreground">Python requests code</p>
          </div>
          <div className="flex items-center gap-2">
            {originalCode && (
              <Button
                variant="default"
                size="sm"
                onClick={onConvert}
                disabled={isConverting}
                data-testid="button-convert-top"
              >
                {isConverting ? (
                  <RefreshCw className="h-4 w-4 animate-spin mr-2" />
                ) : (
                  <RefreshCw className="h-4 w-4 mr-2" />
                )}
                Chuyển đổi
              </Button>
            )}
            <Button
              variant="ghost"
              size="icon"
              onClick={() => copyToClipboard(originalCode, 'original')}
              disabled={!originalCode}
              data-testid="button-copy-original"
            >
              {copiedSide === 'original' ? (
                <Check className="h-4 w-4 text-chart-2" />
              ) : (
                <Copy className="h-4 w-4" />
              )}
            </Button>
          </div>
        </CardHeader>
        <CardContent className="flex-1">
          <div className="h-full min-h-[320px] bg-muted/30 rounded-md p-4 font-mono text-sm overflow-auto">
            {originalCode ? (
              <pre
                className="text-foreground leading-relaxed whitespace-pre-wrap"
                dangerouslySetInnerHTML={{ __html: highlightPythonSyntax(originalCode) }}
                data-testid="text-original-code"
              />
            ) : (
              <div className="flex items-center justify-center h-full text-muted-foreground">
                Upload file Python để bắt đầu
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Converted Code */}
      <Card className="flex flex-col min-h-[400px]">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
          <div className="flex items-center gap-3">
            <div>
              <h3 className="font-medium text-foreground">Code chuyển đổi (Async)</h3>
              <p className="text-sm text-muted-foreground">Aiohttp async code</p>
            </div>
            {getStatusBadge()}
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => copyToClipboard(convertedCode, 'converted')}
              disabled={!convertedCode}
              data-testid="button-copy-converted"
            >
              {copiedSide === 'converted' ? (
                <Check className="h-4 w-4 text-chart-2" />
              ) : (
                <Copy className="h-4 w-4" />
              )}
            </Button>
          </div>
        </CardHeader>
        <CardContent className="flex-1">
          <div className="h-full min-h-[320px] bg-muted/30 rounded-md p-4 font-mono text-sm overflow-auto">
            {conversionStatus === 'error' && errorMessage ? (
              <div className="flex items-start gap-3 text-destructive">
                <AlertTriangle className="h-5 w-5 mt-0.5 flex-shrink-0" />
                <div>
                  <div className="font-medium mb-2">Lỗi chuyển đổi:</div>
                  <div className="text-sm">{errorMessage}</div>
                </div>
              </div>
            ) : convertedCode ? (
              <pre
                className="text-foreground leading-relaxed whitespace-pre-wrap"
                dangerouslySetInnerHTML={{ __html: highlightPythonSyntax(convertedCode) }}
                data-testid="text-converted-code"
              />
            ) : originalCode ? (
              <div className="flex items-center justify-center h-full text-muted-foreground">
                Click "Chuyển đổi" để tạo async code
              </div>
            ) : (
              <div className="flex items-center justify-center h-full text-muted-foreground">
                Upload file để xem preview
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}