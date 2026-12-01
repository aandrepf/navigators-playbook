import { useNavigate } from 'react-router-dom'
import { Button, Card, CardContent, CardDescription, CardTitle } from './ui'

export function EmptyState({
  title,
  subtitle,
  actionLabel,
  actionTo,
  onAction,
}: {
  title: string
  subtitle: string
  actionLabel?: string
  actionTo?: string
  onAction?: () => void
}) {
  const navigate = useNavigate()

  return (
    <Card className="empty-state-box">
      <CardContent>
        <CardTitle>{title}</CardTitle>
        <CardDescription className="empty-state-box__description">
          {subtitle}
        </CardDescription>
        {actionLabel && (onAction || actionTo) && (
          <Button
            variant="default"
            onClick={() => {
              if (onAction) {
                onAction()
              } else if (actionTo) {
                navigate(actionTo)
              }
            }}
          >
            {actionLabel}
          </Button>
        )}
      </CardContent>
    </Card>
  )
}
