import Header from '../Header'
import { useState } from 'react'

export default function HeaderExample() {
  const [isDark, setIsDark] = useState(false)
  const [canDownload, setCanDownload] = useState(true)

  return (
    <Header 
      isDark={isDark}
      onThemeToggle={() => {
        setIsDark(!isDark)
        console.log('Theme toggled to:', !isDark ? 'dark' : 'light')
      }}
      onUpload={() => console.log('Upload clicked')}
      onDownload={() => console.log('Download clicked')}
      canDownload={canDownload}
    />
  )
}