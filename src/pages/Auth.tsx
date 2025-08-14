import { useState } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { Navigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { toast } from '@/hooks/use-toast'
import { Loader2, CheckSquare } from 'lucide-react'

export default function Auth() {
  const { user, signIn, signUp, resetPassword, loading } = useAuth()
  const [isSignUp, setIsSignUp] = useState(false)
  const [isResetPassword, setIsResetPassword] = useState(false)
  const [authLoading, setAuthLoading] = useState(false)
  const [signupSuccess, setSignupSuccess] = useState(false)
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    fullName: '',
  })

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-hero flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-white"></div>
      </div>
    )
  }

  if (user) {
    return <Navigate to="/dashboard" replace />
  }

  if (signupSuccess) {
    return (
      <div className="min-h-screen bg-gradient-hero flex items-center justify-center p-4">
        <div className="w-full max-w-md">
          {/* App branding */}
          <div className="text-center mb-8">
            <div className="inline-flex items-center gap-2 mb-4">
              <CheckSquare className="h-8 w-8 text-white" />
              <h1 className="text-3xl font-bold text-white">To Do</h1>
            </div>
          </div>

          <Card className="backdrop-blur-sm bg-white/95 border-white/20 shadow-xl text-center">
            <CardHeader className="space-y-4">
              <div className="mx-auto w-16 h-16 bg-green-100 rounded-full flex items-center justify-center">
                <CheckSquare className="h-8 w-8 text-green-600" />
              </div>
              <CardTitle className="text-2xl text-green-700">Account Created Successfully! 🎉</CardTitle>
              <CardDescription className="text-lg">
                Welcome to To Do! Your account has been created and we've sent you a confirmation email.
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-6">
              <div className="bg-blue-50 p-4 rounded-lg border border-blue-200">
                <h3 className="font-semibold text-blue-800 mb-3">Next Steps:</h3>
                <ol className="text-left text-blue-700 space-y-2">
                  <li className="flex items-start gap-2">
                    <span className="bg-blue-200 text-blue-800 rounded-full w-5 h-5 flex items-center justify-center text-xs font-bold flex-shrink-0">1</span>
                    Check your email inbox (and spam folder)
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="bg-blue-200 text-blue-800 rounded-full w-5 h-5 flex items-center justify-center text-xs font-bold flex-shrink-0">2</span>
                    Click the confirmation link in the email
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="bg-blue-200 text-blue-800 rounded-full w-5 h-5 flex items-center justify-center text-xs font-bold flex-shrink-0">3</span>
                    Come back here to sign in and start collaborating!
                  </li>
                </ol>
              </div>

              <div className="space-y-3">
                <Button 
                  onClick={() => {
                    setSignupSuccess(false)
                    setIsSignUp(false)
                    setFormData({ email: '', password: '', fullName: '' })
                  }}
                  className="w-full bg-gradient-primary hover:opacity-90"
                >
                  Back to Sign In
                </Button>
                
                <Button 
                  variant="outline"
                  onClick={() => setSignupSuccess(false)}
                  className="w-full"
                >
                  Create Another Account
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    )
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setAuthLoading(true)

    try {
      if (isResetPassword) {
        const { error } = await resetPassword(formData.email)
        if (error) {
          toast({
            variant: "destructive",
            title: "Error",
            description: error.message,
          })
        } else {
          toast({
            title: "Password reset email sent",
            description: "Check your email for reset instructions",
          })
          setIsResetPassword(false)
        }
      } else if (isSignUp) {
        const { error, data } = await signUp(formData.email, formData.password, formData.fullName)
        if (error) {
          toast({
            variant: "destructive",
            title: "Sign up failed",
            description: error.message,
          })
        } else {
          // Check if email confirmation is required
          if (data?.user && !data.user.email_confirmed_at) {
            toast({
              title: "Account created successfully! 🎉",
              description: "Please check your email and click the confirmation link to activate your account.",
              duration: 8000, // Show for 8 seconds
            })
            
            // Show additional info about email confirmation
            setTimeout(() => {
              toast({
                title: "Next steps:",
                description: "1. Check your email inbox (and spam folder) 2. Click the confirmation link 3. Come back to sign in",
                duration: 10000,
              })
            }, 2000)
            
            // Set success state to show success view
            setSignupSuccess(true)
          } else {
            toast({
              title: "Welcome to To Do! 🎉",
              description: "Your account has been created successfully. You can now sign in.",
            })
            
            // Clear form and switch to sign in
            setFormData({ email: '', password: '', fullName: '' })
            setIsSignUp(false)
          }
        }
      } else {
        const { error } = await signIn(formData.email, formData.password)
        if (error) {
          toast({
            variant: "destructive",
            title: "Sign in failed",
            description: error.message,
          })
        } else {
          toast({
            title: "Welcome back!",
            description: "You've successfully signed in",
          })
        }
      }
    } catch (error) {
      toast({
        variant: "destructive",
        title: "An error occurred",
        description: "Please try again later",
      })
    } finally {
      setAuthLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-hero flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        {/* App branding */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-2 mb-4">
            <CheckSquare className="h-8 w-8 text-white" />
            <h1 className="text-3xl font-bold text-white">To Do</h1>
          </div>
          <p className="text-white/80 text-lg">
            Collaborative task management made simple
          </p>
        </div>

        <Card className="backdrop-blur-sm bg-white/95 border-white/20 shadow-xl">
          <CardHeader className="space-y-1">
            <CardTitle className="text-2xl text-center">
              {isResetPassword
                ? 'Reset Password'
                : isSignUp
                ? 'Create Account'
                : 'Welcome Back'}
            </CardTitle>
            <CardDescription className="text-center">
              {isResetPassword
                ? 'Enter your email to reset your password'
                : isSignUp
                ? 'Sign up to start collaborating on tasks'
                : 'Sign in to your workspace'}
            </CardDescription>
          </CardHeader>

          <form onSubmit={handleSubmit}>
            <CardContent className="space-y-4">
              {isSignUp && !isResetPassword && (
                <div className="space-y-2">
                  <Label htmlFor="fullName">Full Name</Label>
                  <Input
                    id="fullName"
                    type="text"
                    placeholder="Enter your full name"
                    value={formData.fullName}
                    onChange={(e) =>
                      setFormData({ ...formData, fullName: e.target.value })
                    }
                    className="h-11"
                  />
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="Enter your email"
                  value={formData.email}
                  onChange={(e) =>
                    setFormData({ ...formData, email: e.target.value })
                  }
                  required
                  className="h-11"
                />
              </div>

              {!isResetPassword && (
                <div className="space-y-2">
                  <Label htmlFor="password">Password</Label>
                  <Input
                    id="password"
                    type="password"
                    placeholder="Enter your password"
                    value={formData.password}
                    onChange={(e) =>
                      setFormData({ ...formData, password: e.target.value })
                    }
                    required
                    className="h-11"
                  />
                </div>
              )}
            </CardContent>

            <CardFooter className="flex flex-col space-y-4">
              <Button
                type="submit"
                className="w-full h-11 bg-gradient-primary hover:opacity-90 font-medium"
                disabled={authLoading}
              >
                {authLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                ) : null}
                {isResetPassword
                  ? 'Send Reset Email'
                  : isSignUp
                  ? 'Create Account'
                  : 'Sign In'}
              </Button>

              {!isResetPassword && (
                <>
                  <Separator />
                  <div className="flex flex-col space-y-2 text-center text-sm">
                    <button
                      type="button"
                      onClick={() => setIsSignUp(!isSignUp)}
                      className="text-primary hover:underline"
                    >
                      {isSignUp
                        ? 'Already have an account? Sign in'
                        : "Don't have an account? Sign up"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsResetPassword(true)}
                      className="text-muted-foreground hover:underline"
                    >
                      Forgot your password?
                    </button>
                  </div>
                </>
              )}

              {isResetPassword && (
                <button
                  type="button"
                  onClick={() => setIsResetPassword(false)}
                  className="text-primary hover:underline text-sm"
                >
                  Back to sign in
                </button>
              )}
            </CardFooter>
          </form>
        </Card>

        {/* Additional info for signup users */}
        {isSignUp && !isResetPassword && (
          <div className="mt-6 p-4 bg-blue-50/20 backdrop-blur-sm rounded-lg border border-blue-200/30">
            <div className="flex items-start gap-3">
              <div className="w-2 h-2 bg-blue-400 rounded-full mt-2 flex-shrink-0"></div>
              <div className="text-sm text-blue-100">
                <p className="font-medium mb-1">What happens next?</p>
                <ul className="space-y-1 text-blue-200/80">
                  <li>• We'll send you a confirmation email</li>
                  <li>• Click the link in the email to verify your account</li>
                  <li>• Then come back to sign in and start collaborating!</li>
                </ul>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}