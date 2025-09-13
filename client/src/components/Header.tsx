import { Button } from "@/components/ui/button"
import { Moon, Sun, Upload, Download, FileCode } from "lucide-react"
import { useState } from "react"

interface HeaderProps {
  onThemeToggle?: () => void
  isDark?: boolean
  onUpload?: () => void
  onDownload?: () => void
  canDownload?: boolean
}

export default function Header({
  onThemeToggle,
  isDark = false,
  onUpload,
  onDownload,
  canDownload = false
}: HeaderProps) {
  return (
    <header className="border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 sticky top-0 z-50">
      <div className="flex items-center justify-between p-4 gap-4">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <FileCode className="h-6 w-6 text-primary" />
            <h1 className="text-lg font-semibold text-foreground">
              Requests to Async Converter
            </h1>
          </div>
          <div className="hidden sm:block text-sm text-muted-foreground">
            Tự động chuyển đổi Python requests sang aiohttp
          </div>
        </div>
        
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={onUpload}
            data-testid="button-upload"
          >
            <Upload className="h-4 w-4 mr-2" />
            Upload File
          </Button>
          
          <Button
            variant={canDownload ? "default" : "outline"}
            size="sm"
            onClick={onDownload}
            disabled={!canDownload}
            data-testid="button-download"
          >
            <Download className="h-4 w-4 mr-2" />
            Download
          </Button>
          
          <Button
            variant="ghost"
            size="icon"
            onClick={onThemeToggle}
            data-testid="button-theme-toggle"
          >
            {isDark ? (
              <Sun className="h-4 w-4" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </Button>
        </div>
      </div>
    </header>
  )
}