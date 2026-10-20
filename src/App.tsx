import { lazy, Suspense } from 'react'
import { ErrorScreen, LoadingScreen, SignedOutScreen, VerifyScreen } from './auth/AuthScreens'
import { UpdateNotice } from './pwa/UpdateNotice'
import { useSession } from './session'

// The list (and Firestore with it) is downloaded only once someone is signed in.
const ShoppingList = lazy(() =>
  import('./list/ShoppingList').then((m) => ({ default: m.ShoppingList })),
)
const OnboardingScreen = lazy(() => import('./onboarding/OnboardingScreen'))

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
    case 'onboarding':
      return (
        <Suspense fallback={<LoadingScreen />}>
          <OnboardingScreen
            uid={session.uid}
            email={session.email}
            displayName={session.displayName}
            done={recheck}
          />
        </Suspense>
      )
    case 'error':
      return <ErrorScreen message={session.message} retry={() => void recheck()} />
    case 'ready':
      return (
        <Suspense fallback={<LoadingScreen />}>
          <ShoppingList
            uid={session.uid}
            familyId={session.familyId}
            displayName={session.displayName}
            role={session.role}
          />
        </Suspense>
      )
  }
}
