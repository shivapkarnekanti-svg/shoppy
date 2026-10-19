import {
  ErrorScreen,
  LoadingScreen,
  NotAllowedScreen,
  SignedOutScreen,
  VerifyScreen,
} from './auth/AuthScreens'
import { ShoppingList } from './list/ShoppingList'
import { useSession } from './session'

export function App() {
  const { session, recheck } = useSession()
  switch (session.status) {
    case 'loading':
      return <LoadingScreen />
    case 'signedOut':
      return <SignedOutScreen />
    case 'unverified':
      return <VerifyScreen email={session.email} recheck={recheck} />
    case 'notAllowed':
      return <NotAllowedScreen email={session.email} />
    case 'error':
      return <ErrorScreen message={session.message} retry={() => void recheck()} />
    case 'ready':
      return <ShoppingList uid={session.uid} displayName={session.displayName} />
  }
}
