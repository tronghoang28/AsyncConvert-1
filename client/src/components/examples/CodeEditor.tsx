import CodeEditor from '../CodeEditor'
import { useState } from 'react'

export default function CodeEditorExample() {
  const [conversionStatus, setConversionStatus] = useState<'idle' | 'converting' | 'success' | 'error'>('idle')
  const [convertedCode, setConvertedCode] = useState('')

  const sampleOriginalCode = `import requests

def get_user_data(user_id):
    response = requests.get(f"https://api.example.com/users/{user_id}")
    return response.json()

def post_user_data(user_data):
    headers = {"Content-Type": "application/json"}
    response = requests.post("https://api.example.com/users", 
                           json=user_data, headers=headers)
    return response.status_code == 201

# Sử dụng functions
user = get_user_data(123)
result = post_user_data({"name": "John", "email": "john@example.com"})`

  const sampleConvertedCode = `import asyncio
import aiohttp

async def get_user_data(session, user_id):
    async with session.get(f"https://api.example.com/users/{user_id}") as response:
        return await response.json()

async def post_user_data(session, user_data):
    headers = {"Content-Type": "application/json"}
    async with session.post("https://api.example.com/users", 
                           json=user_data, headers=headers) as response:
        return response.status == 201

# Sử dụng async functions
async def main():
    async with aiohttp.ClientSession() as session:
        user = await get_user_data(session, 123)
        result = await post_user_data(session, {"name": "John", "email": "john@example.com"})

if __name__ == "__main__":
    asyncio.run(main())`

  const handleConvert = () => {
    setConversionStatus('converting')
    console.log('Starting conversion...')
    
    setTimeout(() => {
      setConvertedCode(sampleConvertedCode)
      setConversionStatus('success')
      console.log('Conversion completed successfully')
    }, 2000)
  }

  return (
    <CodeEditor 
      originalCode={sampleOriginalCode}
      convertedCode={convertedCode}
      isConverting={conversionStatus === 'converting'}
      conversionStatus={conversionStatus}
      onConvert={handleConvert}
    />
  )
}