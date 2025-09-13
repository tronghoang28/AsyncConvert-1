import ConversionStats from '../ConversionStats'

export default function ConversionStatsExample() {
  const sampleStats = {
    totalFunctions: 12,
    convertedFunctions: 10,
    successRate: 83.3,
    conversionTime: 1.25,
    issuesFound: 2
  }

  return (
    <ConversionStats stats={sampleStats} />
  )
}