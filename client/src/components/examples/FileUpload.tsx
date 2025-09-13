import FileUpload from '../FileUpload'

export default function FileUploadExample() {
  return (
    <FileUpload 
      onFileUpload={(content, filename) => {
        console.log('File uploaded in example:', filename, 'Content length:', content.length)
      }}
    />
  )
}