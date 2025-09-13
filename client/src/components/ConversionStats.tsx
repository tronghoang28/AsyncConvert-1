import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { CheckCircle, Clock, AlertTriangle, FileCode } from "lucide-react"

interface ConversionStatsProps {
  stats: {
    totalFunctions?: number
    convertedFunctions?: number
    successRate?: number
    conversionTime?: number
    issuesFound?: number
  }
  className?: string
}

export default function ConversionStats({ stats, className = "" }: ConversionStatsProps) {
  const {
    totalFunctions = 0,
    convertedFunctions = 0,
    successRate = 0,
    conversionTime = 0,
    issuesFound = 0
  } = stats

  const formatTime = (seconds: number) => {
    if (seconds < 1) return `${Math.round(seconds * 1000)}ms`
    return `${seconds.toFixed(1)}s`
  }

  const getSuccessRateColor = (rate: number) => {
    if (rate >= 90) return "text-chart-2"
    if (rate >= 70) return "text-chart-3"
    return "text-destructive"
  }

  return (
    <div className={`grid grid-cols-2 lg:grid-cols-4 gap-4 ${className}`}>
      <Card>
        <CardContent className="p-4">
          <div className="flex items-center gap-3">
            <FileCode className="h-5 w-5 text-primary" />
            <div>
              <div className="text-2xl font-bold text-foreground" data-testid="text-total-functions">
                {totalFunctions}
              </div>
              <div className="text-sm text-muted-foreground">Tổng functions</div>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-4">
          <div className="flex items-center gap-3">
            <CheckCircle className="h-5 w-5 text-chart-2" />
            <div>
              <div className="text-2xl font-bold text-foreground" data-testid="text-converted-functions">
                {convertedFunctions}
              </div>
              <div className="text-sm text-muted-foreground">Đã chuyển đổi</div>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-4">
          <div className="flex items-center gap-3">
            <Clock className="h-5 w-5 text-chart-3" />
            <div>
              <div className="text-2xl font-bold text-foreground" data-testid="text-conversion-time">
                {formatTime(conversionTime)}
              </div>
              <div className="text-sm text-muted-foreground">Thời gian</div>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2">
                <div>
                  <div className={`text-2xl font-bold ${getSuccessRateColor(successRate)}`} data-testid="text-success-rate">
                    {successRate.toFixed(0)}%
                  </div>
                  <div className="text-sm text-muted-foreground">Thành công</div>
                </div>
              </div>
            </div>
            {issuesFound > 0 && (
              <Badge variant="secondary" className="flex items-center gap-1" data-testid="badge-issues">
                <AlertTriangle className="h-3 w-3" />
                {issuesFound}
              </Badge>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}