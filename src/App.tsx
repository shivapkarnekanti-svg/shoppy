import { lazy, Suspense } from 'react'
import {
  ErrorScreen,
  LoadingScreen,
  NotAllowedScreen,
  SignedOutScreen,
  VerifyScreen,
} from './auth/AuthScreens'
import { UpdateNotice } from './pwa/UpdateNotice'
import { useSession } from './session'

// The list (and Firestore with it) is downloaded only once someone is signed in.
const ShoppingList = lazy(() =>
  import('./list/ShoppingList').then((m) => ({ default: m.ShoppingList })),
)

export function App() {
  return (
    <>
      <UpdateNotice />
      <Screen />
    </>
  )
}

function Screen() {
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
      return (
        <Suspense fallback={<LoadingScreen />}>
          <ShoppingList uid={session.uid} displayName={session.displayName} role={session.role} />
        </Suspense>
      )
  }
}
