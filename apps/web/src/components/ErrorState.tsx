import { AlertCircleIcon } from './NavIcons'
import { Button, Card, CardContent, CardTitle } from './ui'

export function ErrorState({
  message,
  onRetry,
}: {
  message: string
  onRetry?: () => void
}) {
  return (
    <Card className="error-state-box" role="alert">
      <CardContent>
        <div className="error-state-box__header">
          <AlertCircleIcon size={20} className="error-state-box__icon" />
          <CardTitle>{message}</CardTitle>
        </div>
        {onRetry && (
          <div className="error-state-box__actions">
            <Button variant="outline" onClick={onRetry}>
              Tentar novamente
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
